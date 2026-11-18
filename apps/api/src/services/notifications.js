import { Notification, Organisation, User } from '../models.js';

/** Persist recipient-scoped events in the same transaction as the public ticket change. */
async function notifyRecipients({ ticket, type, eventKey, session }, role) {
  const recipients = await User.find({
    role,
    active: true,
    ...(role === 'client_user'
      ? { organisationId: ticket.organisationId }
      : {}),
  })
    .select('_id')
    .session(session);
  if (!recipients.length) return [];
  const company = await Organisation.findById(ticket.organisationId)
    .select('name')
    .session(session);
  return Notification.insertMany(
    recipients.map((user) => ({
      recipientId: user._id,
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
export const notifyAdmins = (event) =>
  notifyRecipients(event, 'platform_admin');
// Call only for public events. Internal note bodies, filenames and counts are never notification payloads.
export const notifyClients = (event) => notifyRecipients(event, 'client_user');

/** Company membership is checked as well as ownership to hide old events after a user transfer. */
export function notificationScope(user) {
  if (user.role === 'platform_admin') return { recipientId: user._id };
  if (user.role === 'client_user' && user.organisationId)
    return { recipientId: user._id, organisationId: user.organisationId };
  throw Object.assign(new Error('Notification access denied'), { status: 403 });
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
