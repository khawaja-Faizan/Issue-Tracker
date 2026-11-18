import { readTicketQuery } from '../services/ticketQueries.js';
import {
  parseRequestImages,
  normalizeAttachments,
} from '../middleware/images.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Organisation, Ticket } from '../models.js';
import {
  requireAuth,
  requireAdmin,
  validate,
  ticketSchema,
  updateSchema,
  assignSchema,
} from '../security.js';
import {
  createCompanyTicket,
  changeTicketStatus,
  assignTicket,
  archiveTicket,
} from '../services/tickets.js';

const router = Router();
const assignee = assignSchema.shape.userId;
const createSchema = ticketSchema.extend({
  status: updateSchema.shape.status.default('open'),
  assignedTo: assignee.default(null),
});

// This directory is admin-only. Clients cannot use a URL company ID to override their session tenant.
router.use(
  '/companies/:companyId',
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.companyId))
        return res.status(404).json({ error: 'Client not found' });
      const company = await Organisation.findById(req.params.companyId)
        .select('name createdAt')
        .lean();
      if (!company) return res.status(404).json({ error: 'Client not found' });
      req.boardCompany = company;
      next();
    } catch (error) {
      next(error);
    }
  },
);
router.get('/companies/:companyId', (req, res) =>
  res.json({ organisation: req.boardCompany }),
);
router.get('/companies/:companyId/tickets', async (req, res, next) => {
  try {
    const input = validate(
      z
        .object({
          status: updateSchema.shape.status,
          priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
          search: z.string().trim().max(100).optional(),
          assignee: z
            .union([
              z.string().regex(/^[a-f\d]{24}$/i),
              z.literal('unassigned'),
            ])
            .optional(),
          archived: z.enum(['true', 'false']).default('false'),
          page: z.coerce.number().int().min(1).max(100000).default(1),
        })
        .strict(),
      req.query,
    );
    const { scope: filters } = readTicketQuery(req.user, {
      ...input,
      organisationId: String(req.boardCompany._id),
    });
    const scope = {
      ...filters,
      archivedAt: input.archived === 'true' ? { $ne: null } : null,
    };
    const [tickets, total] = await Promise.all([
      Ticket.find(scope)
        .select(
          'title priority status organisationId assignedTo createdAt updatedAt archivedAt',
        )
        .populate('assignedTo', 'name')
        .sort({ createdAt: -1, _id: -1 })
        .skip((input.page - 1) * 20)
        .limit(20)
        .lean(),
      Ticket.countDocuments(scope),
    ]);
    res.json({
      tickets,
      total,
      page: input.page,
      pages: Math.ceil(total / 20),
    });
  } catch (error) {
    next(error);
  }
});
router.post(
  '/companies/:companyId/tickets',
  parseRequestImages,
  async (req, res, next) => {
    try {
      const ticket = await createCompanyTicket(
        validate(createSchema, req.body),
        req.boardCompany._id,
        req.user,
        await normalizeAttachments(req.files),
        req.app.locals.publishNotifications,
      );
      res.status(201).json({ ticket });
    } catch (error) {
      next(error);
    }
  },
);

/** Bind every mutation to both IDs, so a stale/forged card cannot change another board. */
function mutation(action, schema) {
  return async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.ticketId))
        return res.status(404).json({ error: 'Ticket not found' });
      const input = validate(schema, req.body);
      const ticket = await action(
        req.params.ticketId,
        input,
        req.user,
        { organisationId: req.boardCompany._id },
        req.app.locals.publishNotifications,
      );
      res.json({ ticket });
    } catch (error) {
      next(error);
    }
  };
}
router.patch(
  '/companies/:companyId/tickets/:ticketId/status',
  mutation(
    (id, input, user, scope, publish) =>
      changeTicketStatus(id, input.status, user, scope, publish),
    updateSchema,
  ),
);
router.patch(
  '/companies/:companyId/tickets/:ticketId/assign',
  mutation(
    (id, input, user, scope) => assignTicket(id, input.userId, user, scope),
    assignSchema,
  ),
);
router.patch(
  '/companies/:companyId/tickets/:ticketId/archive',
  mutation(
    (id, input, user, scope) => archiveTicket(id, input.archived, user, scope),
    z.object({ archived: z.boolean() }).strict(),
  ),
);
export default router;
