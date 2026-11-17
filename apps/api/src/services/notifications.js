import { Notification, Organisation, User } from '../models.js';

/** Persist notifications inside the ticket/comment transaction, never before its commit. */
export async function notifyAdmins({ ticket, type, eventKey, session }) {
  const recipients = await User.find({ role: 'platform_admin', active: true })
    .select('_id')
    .session(session);
  if (!recipients.length) return [];
  const company = await Organisation.findById(ticket.organisationId)
    .select('name')
    .session(session);
  return Notification.insertMany(
    recipients.map((admin) => ({
      recipientId: admin._id,
      ticketId: ticket._id,
      organisationId: ticket.organisationId,
      type,
      eventKey,
      ticketTitle: ticket.title,
      companyName: company?.name || 'Unavailable business',
    })),
    { session },
  );
}

/** A socket hint may be lost; durable records remain available through the authorized API. */
export async function publishCommitted(notifications, publish) {
  if (!publish || !notifications.length) return;
  try {
    await publish(notifications);
  } catch {
    console.error(JSON.stringify({ event: 'notification_delivery_deferred' }));
  }
}

export function safeNotification(notification) {
  return {
    _id: String(notification._id),
    ticketId: String(notification.ticketId),
    type: notification.type,
    ticketTitle: notification.ticketTitle,
    companyName: notification.companyName,
    createdAt: notification.createdAt,
    readAt: notification.readAt,
  };
}
