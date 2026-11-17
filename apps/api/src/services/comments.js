import mongoose from 'mongoose';
import { Ticket, TicketActivity } from '../models.js';
import { ticketScope } from '../security.js';
import { notifyAdmins, publishCommitted } from './notifications.js';

/** Append immutable activity after checking company access; clients can only post public replies. */
export async function addComment(id, user, input, publish) {
  const result = await mongoose.connection.transaction(async (session) => {
    const ticket = await Ticket.findOne({
      _id: id,
      ...ticketScope(user),
    }).session(session);
    if (!ticket) {
      const error = new Error('Ticket not found');
      error.status = 404;
      throw error;
    }
    const [activity] = await TicketActivity.create(
      [
        {
          ticketId: ticket._id,
          organisationId: ticket.organisationId,
          actorId: user._id,
          actorRole: user.role,
          type: 'comment',
          message: input.message,
          visibility:
            user.role === 'platform_admin'
              ? input.visibility || 'public'
              : 'public',
        },
      ],
      { session },
    );
    const notifications =
      user.role === 'client_user'
        ? await notifyAdmins({
            ticket,
            type: 'client_comment',
            eventKey: `comment:${activity._id}`,
            session,
          })
        : [];
    return { activity, notifications };
  });
  await publishCommitted(result.notifications, publish);
  return result.activity;
}
