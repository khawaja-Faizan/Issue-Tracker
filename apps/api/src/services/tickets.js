import { storeAttachments } from './attachments.js';
import mongoose from 'mongoose';
import {
  notifyAdmins,
  notifyClients,
  publishCommitted,
} from './notifications.js';
import { Organisation, Ticket, TicketActivity, User } from '../models.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/** Commit a ticket and its audit entry together; Atlas/replica set required. */
// Callers must validate input and authenticate/authorize the user before entering this service.
export function createTicket(input, user, publish, images = []) {
  return persistTicket(input, user, user.organisationId, publish, images);
}

/** Only a validated admin board route can choose a company for an on-behalf request. */
export async function createCompanyTicket(
  input,
  organisationId,
  user,
  images = [],
  publish,
) {
  if (user.role !== 'platform_admin')
    throw httpError(403, 'Admin access required');
  if (!(await Organisation.exists({ _id: organisationId })))
    throw httpError(404, 'Client not found');
  return persistTicket(input, user, organisationId, publish, images);
}

async function persistTicket(input, user, organisationId, publish, images) {
  const result = await mongoose.connection.transaction(async (session) => {
    let assignee;
    if (input.assignedTo) {
      assignee = await User.findOne({
        _id: input.assignedTo,
        role: 'platform_admin',
        active: true,
      }).session(session);
      if (!assignee)
        throw httpError(400, 'Assignee must be an active platform admin');
    }
    // Server-owned fields come last so even an accidental input field cannot override ownership.
    const [ticket] = await Ticket.create(
      [{ ...input, organisationId, createdBy: user._id }],
      { session },
    );
    await storeAttachments(images, ticket, session);
    await TicketActivity.create(
      [
        {
          ticketId: ticket._id,
          organisationId: ticket.organisationId,
          actorId: user._id,
          actorRole: user.role,
          type: 'created',
          message:
            user.role === 'platform_admin'
              ? `Ticket created by an administrator in ${ticket.status}`
              : 'Ticket created',
        },
      ],
      { session },
    );
    if (assignee)
      await TicketActivity.create(
        [
          {
            ticketId: ticket._id,
            organisationId: ticket.organisationId,
            actorId: user._id,
            actorRole: user.role,
            type: 'assigned',
            from: null,
            to: String(assignee._id),
            message: `Assigned to ${assignee.name}`,
          },
        ],
        { session },
      );
    // Only client-originated requests generate admin notifications; avoid self-notifying board actions.
    const notifications =
      user.role === 'client_user'
        ? await notifyAdmins({
            ticket,
            type: 'ticket_created',
            eventKey: `ticket:${ticket._id}:created`,
            session,
          })
        : await notifyClients({
            ticket,
            type: 'ticket_created',
            eventKey: `ticket:${ticket._id}:created`,
            session,
          });
    return { ticket, notifications };
  });
  await publishCommitted(result.notifications, publish);
  return result.ticket;
}

/**
 * Apply an admin-authorized ticket change and its history as one commit.
 * Reading inside the transaction lets conflicting writes retry against current state.
 * The callback returns activity fields, or null when nothing actually changed.
 * Keep side effects such as emails outside this callback because it may run again.
 */
async function updateWithActivity(id, user, update, scope = {}, publish) {
  const result = await mongoose.connection.transaction(async (session) => {
    const ticket = await Ticket.findOne({ _id: id, ...scope }).session(session);
    if (!ticket) throw httpError(404, 'Ticket not found');
    const activity = await update(ticket, session);
    // Retrying an unchanged status/assignee must not add a misleading duplicate event.
    if (!activity) return { ticket, notifications: [] };
    await ticket.save({ session });
    const [event] = await TicketActivity.create(
      [
        {
          ticketId: ticket._id,
          organisationId: ticket.organisationId,
          actorId: user._id,
          actorRole: user.role,
          ...activity,
        },
      ],
      { session },
    );
    const notifications =
      activity.type === 'status_changed'
        ? await notifyClients({
            ticket,
            type: 'status_changed',
            eventKey: `status:${event._id}`,
            session,
          })
        : [];
    return { ticket, notifications };
  });
  await publishCommitted(result.notifications, publish);
  return result.ticket;
}

/** Change status and preserve its previous value in the same transaction. */
export function changeTicketStatus(id, status, user, scope, publish) {
  return updateWithActivity(
    id,
    user,
    (ticket) => {
      const previous = ticket.status;
      if (previous === status) return null;
      ticket.status = status;
      return {
        type: 'status_changed',
        from: previous,
        to: status,
        message: `Status changed from ${previous} to ${status}`,
      };
    },
    scope,
    publish,
  );
}

/** Assign only an active admin and record each effective assignment once. */
export function assignTicket(id, userId, user, scope) {
  return updateWithActivity(
    id,
    user,
    async (ticket, session) => {
      const assignee = userId
        ? await User.findOne({
            _id: userId,
            role: 'platform_admin',
            active: true,
          }).session(session)
        : null;
      if (userId && !assignee)
        throw httpError(400, 'Assignee must be an active platform admin');
      const previous = ticket.assignedTo?.toString() || null;
      if (previous === userId) return null;
      ticket.assignedTo = assignee?._id || null;
      return {
        type: 'assigned',
        from: previous,
        to: userId,
        message: assignee
          ? `Assigned to ${assignee.name}`
          : 'Assignment cleared',
      };
    },
    scope,
  );
}

/** Archive/restore within the URL's company and preserve every effective change atomically. */
export function archiveTicket(id, archived, user, scope) {
  return updateWithActivity(
    id,
    user,
    (ticket) => {
      if (Boolean(ticket.archivedAt) === archived) return null;
      ticket.archivedAt = archived ? new Date() : null;
      ticket.archivedBy = archived ? user._id : null;
      return {
        type: archived ? 'archived' : 'restored',
        message: archived
          ? 'Removed from the active client board'
          : 'Restored to the active client board',
      };
    },
    scope,
  );
}
