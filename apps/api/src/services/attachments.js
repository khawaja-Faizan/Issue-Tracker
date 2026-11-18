import { Ticket, TicketActivity, TicketImage } from '../models.js';
import { ticketScope } from '../security.js';

export const attachmentMetadataFields =
  'name kind contentType size width height activityId';

/** Save with the parent ticket/activity transaction; clients never supply ownership/visibility fields. */
export async function storeAttachments(
  attachments,
  ticket,
  session,
  activityId = null,
) {
  if (!attachments.length) return;
  await TicketImage.create(
    attachments.map((attachment) => ({
      ...attachment,
      ticketId: ticket._id,
      organisationId: ticket.organisationId,
      activityId,
    })),
    { session, ordered: true },
  );
}

/** Internal-note files inherit the note's visibility, including direct binary URLs. */
export async function readAttachment(req, res, next) {
  try {
    const ticket = await Ticket.findOne({
      _id: req.params.id,
      ...ticketScope(req.user),
    })
      .select('organisationId')
      .lean();
    const id = req.params.attachmentId || req.params.imageId;
    if (!ticket || !/^[a-f\d]{24}$/i.test(id))
      return res.status(404).json({ error: 'Attachment not found' });
    const attachment = await TicketImage.findOne({
      _id: id,
      ticketId: ticket._id,
      organisationId: ticket.organisationId,
    }).select('+data');
    if (
      !attachment ||
      (req.params.imageId && !attachment.contentType.startsWith('image/'))
    )
      return res.status(404).json({ error: 'Attachment not found' });
    if (attachment.activityId) {
      const activity = await TicketActivity.exists({
        _id: attachment.activityId,
        ticketId: ticket._id,
        organisationId: ticket.organisationId,
        ...(req.user.role === 'platform_admin' ? {} : { visibility: 'public' }),
      });
      if (!activity)
        return res.status(404).json({ error: 'Attachment not found' });
    }
    const kind = attachment.kind || 'image';
    const extension = {
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'application/pdf': 'pdf',
      'text/plain': 'txt',
    }[attachment.contentType];
    res.set({
      'Content-Type': attachment.contentType,
      'Content-Disposition': `${kind === 'file' ? 'attachment' : 'inline'}; filename="attachment.${extension}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    res.send(Buffer.from(attachment.data));
  } catch (error) {
    next(error);
  }
}
