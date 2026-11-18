import {
  attachmentMetadataFields,
  readAttachment,
} from '../services/attachments.js';
import {
  parseRequestImages,
  normalizeAttachments,
} from '../middleware/images.js';
import { addComment } from '../services/comments.js';
import { Router } from 'express';
import {
  readBusinessScope,
  readTicketQuery,
} from '../services/ticketQueries.js';
import { Ticket, TicketActivity, TicketImage } from '../models.js';
import {
  createTicket,
  changeTicketStatus,
  assignTicket,
} from '../services/tickets.js';
import {
  commentSchema,
  ticketSchema,
  updateSchema,
  assignSchema,
  noteSchema,
  validate,
  requireAuth,
  requireAdmin,
  ticketScope,
  validId,
} from '../security.js';
const router = Router();
// Reject cross-company multipart replies before buffering or decoding their files.
async function authorizeReplyUpload(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  try {
    if (
      !(await Ticket.exists({ _id: req.params.id, ...ticketScope(req.user) }))
    )
      return res.status(404).json({ error: 'Ticket not found' });
    next();
  } catch (error) {
    next(error);
  }
}

router.post(
  '/tickets',
  requireAuth,
  (req, res, next) =>
    req.user.role === 'client_user'
      ? next()
      : res.status(403).json({ error: 'Only client users create tickets' }),
  parseRequestImages,
  async (req, res, next) => {
    try {
      const input = validate(ticketSchema, req.body);
      // Refuse client accounts without a company before the service writes any data.
      // createTicket supplies ownership from req.user; input cannot set organisationId.
      ticketScope(req.user);
      const ticket = await createTicket(
        input,
        req.user,
        req.app.locals.publishNotifications,
        await normalizeAttachments(req.files),
      );
      res.status(201).json({ ticket });
    } catch (e) {
      next(e);
    }
  },
);
router.get('/tickets', requireAuth, async (req, res, next) => {
  try {
    const { scope, page, sort, prioritySort, priorityOrder } = readTicketQuery(
      req.user,
      req.query,
    );
    const limit = 20;
    // Priority has a business order rather than alphabetical order. Sort IDs in MongoDB,
    // then populate only this page; the same scoped filter supplies the total count.
    let ticketQuery;
    if (prioritySort) {
      const rows = await Ticket.aggregate([
        { $match: scope },
        {
          $addFields: {
            priorityRank: { $indexOfArray: [priorityOrder, '$priority'] },
          },
        },
        { $sort: { priorityRank: -1, createdAt: -1, _id: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      const ids = rows.map((row) => row._id);
      const tickets = await Ticket.find({ ...scope, _id: { $in: ids } })
        .populate('organisationId', 'name')
        .populate('assignedTo', 'name')
        .lean();
      ticketQuery = Promise.resolve(
        ids
          .map((id) =>
            tickets.find((ticket) => String(ticket._id) === String(id)),
          )
          .filter(Boolean),
      );
    } else {
      ticketQuery = Ticket.find(scope)
        .populate('organisationId', 'name')
        .populate('assignedTo', 'name')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    }
    const [tickets, total] = await Promise.all([
      ticketQuery,
      Ticket.countDocuments(scope),
    ]);
    res.json({ tickets, total, page, pages: Math.ceil(total / limit) });
  } catch (e) {
    next(e);
  }
});
router.get('/dashboard', requireAuth, async (req, res, next) => {
  try {
    const scope = readBusinessScope(req.user, req.query);
    // Every facet starts after the company match. This also scopes chart values and
    // prevents aggregate counts from revealing another company's workload.
    const facets = {
      statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
      priorities: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
    };
    if (req.user.role === 'platform_admin')
      facets.businesses = [
        { $group: { _id: '$organisationId', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'organisations',
            localField: '_id',
            foreignField: '_id',
            as: 'organisation',
          },
        },
        {
          $project: {
            _id: 1,
            count: 1,
            name: {
              $ifNull: [
                { $arrayElemAt: ['$organisation.name', 0] },
                'Unavailable business',
              ],
            },
          },
        },
        { $sort: { count: -1, name: 1 } },
      ];
    const [groups] = await Ticket.aggregate([
      { $match: scope },
      { $facet: facets },
    ]);
    const byStatus = Object.fromEntries(
      ['open', 'in_progress', 'resolved', 'closed'].map((key) => [key, 0]),
    );
    const byPriority = Object.fromEntries(
      ['low', 'medium', 'high', 'urgent'].map((key) => [key, 0]),
    );
    for (const group of groups.statuses) byStatus[group._id] = group.count;
    for (const group of groups.priorities) byPriority[group._id] = group.count;
    const total = Object.values(byStatus).reduce(
      (sum, count) => sum + count,
      0,
    );
    const result = { total, byStatus, byPriority };
    if (req.user.role === 'platform_admin')
      result.byBusiness = groups.businesses;
    res.json(result);
  } catch (e) {
    next(e);
  }
});
router.get('/tickets/:id', requireAuth, validId, async (req, res, next) => {
  try {
    // Knowing a ticket ID is not permission to read it: both ID and company must match.
    // Example: a Company A user opening Company B's URL gets no matching document.
    const ticket = await Ticket.findOne({
      _id: req.params.id,
      ...ticketScope(req.user),
    })
      .populate('organisationId', 'name')
      .populate('createdBy', 'name')
      .populate('assignedTo', 'name')
      .lean();
    // Use the same response for missing and inaccessible tickets to avoid confirming existence.
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    // Public visibility is enforced by the API, never by client-side filtering.
    const scope = {
      ticketId: ticket._id,
      organisationId: ticket.organisationId?._id,
    };
    // Exclude internal messages from the database result, so they never reach a client response.
    if (req.user.role !== 'platform_admin') scope.visibility = 'public';
    const activities = await TicketActivity.find(scope)
      .populate('actorId', 'name role')
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    // Fetch only files from visible activities; internal filenames must never enter a client response.
    const attachments = await TicketImage.find({
      ticketId: ticket._id,
      organisationId: ticket.organisationId?._id,
      $or: [
        { activityId: null },
        { activityId: { $in: activities.map((activity) => activity._id) } },
      ],
    })
      .select(attachmentMetadataFields)
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const ticketAttachments = attachments.filter(
      (attachment) => !attachment.activityId,
    );
    res.json({
      ticket,
      attachments: ticketAttachments,
      images: ticketAttachments.filter(
        (attachment) => (attachment.kind || 'image') === 'image',
      ),
      activities: activities.map((activity) => ({
        ...activity,
        attachments: attachments.filter(
          (attachment) =>
            String(attachment.activityId) === String(activity._id),
        ),
      })),
    });
  } catch (e) {
    next(e);
  }
});
// These management routes require a platform admin before calling cross-company services.
// Frontend role guards are navigation helpers; requireAdmin is the authorization check.
router.patch(
  '/tickets/:id/status',
  requireAuth,
  requireAdmin,
  validId,
  async (req, res, next) => {
    try {
      const { status } = validate(updateSchema, req.body);
      const ticket = await changeTicketStatus(
        req.params.id,
        status,
        req.user,
        undefined,
        req.app.locals.publishNotifications,
      );
      res.json({ ticket });
    } catch (e) {
      next(e);
    }
  },
);
router.patch(
  '/tickets/:id/assign',
  requireAuth,
  requireAdmin,
  validId,
  async (req, res, next) => {
    try {
      const { userId } = validate(assignSchema, req.body);
      const ticket = await assignTicket(req.params.id, userId, req.user);
      res.json({ ticket });
    } catch (e) {
      next(e);
    }
  },
);
router.post(
  '/tickets/:id/notes',
  requireAuth,
  requireAdmin,
  validId,
  authorizeReplyUpload,
  parseRequestImages,
  async (req, res, next) => {
    try {
      const input = validate(noteSchema, req.body);
      const activity = await addComment(
        req.params.id,
        req.user,
        input,
        req.app.locals.publishNotifications,
        await normalizeAttachments(req.files),
      );
      res.status(201).json({ activity });
    } catch (e) {
      next(e);
    }
  },
);

router.post(
  '/tickets/:id/comments',
  requireAuth,
  validId,
  authorizeReplyUpload,
  parseRequestImages,
  async (req, res, next) => {
    try {
      const input = validate(commentSchema, req.body);
      const activity = await addComment(
        req.params.id,
        req.user,
        input,
        req.app.locals.publishNotifications,
        await normalizeAttachments(req.files),
      );
      res.status(201).json({ activity });
    } catch (error) {
      next(error);
    }
  },
);

// Legacy image links and new attachment links share exactly the same authorization.
router.get(
  '/tickets/:id/images/:imageId',
  requireAuth,
  validId,
  readAttachment,
);
router.get(
  '/tickets/:id/attachments/:attachmentId',
  requireAuth,
  validId,
  readAttachment,
);

export default router;
