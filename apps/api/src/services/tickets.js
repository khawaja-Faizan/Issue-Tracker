import mongoose from 'mongoose';
import { notifyAdmins, publishCommitted } from './notifications.js';
import { Ticket, TicketActivity, User } from '../models.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/** Commit a ticket and its audit entry together; Atlas/replica set required. */
// Callers must validate input and authenticate/authorize the user before entering this service.
export async function createTicket(input, user, publish) {
  const result = await mongoose.connection.transaction(async (session) => {
    // Server-owned fields come last so even an accidental input field cannot override ownership.
    const [ticket] = await Ticket.create(
      [{ ...input, organisationId: user.organisationId, createdBy: user._id }],
      { session },
    );
    await TicketActivity.create(
      [
        {
          ticketId: ticket._id,
          organisationId: ticket.organisationId,
          actorId: user._id,
          actorRole: user.role,
          type: 'created',
          message: 'Ticket created',
        },
      ],
      { session },
    );
    const notifications = await notifyAdmins({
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
async function updateWithActivity(id, user, update) {
  return mongoose.connection.transaction(async (session) => {
    const ticket = await Ticket.findById(id).session(session);
    if (!ticket) throw httpError(404, 'Ticket not found');
    const activity = await update(ticket, session);
    // Retrying an unchanged status/assignee must not add a misleading duplicate event.
    if (!activity) return ticket;
    await ticket.save({ session });
    await TicketActivity.create(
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
    return ticket;
  });
}

/** Change status and preserve its previous value in the same transaction. */
export function changeTicketStatus(id, status, user) {
  return updateWithActivity(id, user, (ticket) => {
    const previous = ticket.status;
    if (previous === status) return null;
    ticket.status = status;
    return {
      type: 'status_changed',
      from: previous,
      to: status,
      message: `Status changed from ${previous} to ${status}`,
    };
  });
}

/** Assign only an active admin and record each effective assignment once. */
export function assignTicket(id, userId, user) {
  return updateWithActivity(id, user, async (ticket, session) => {
    const assignee = await User.findOne({
      _id: userId,
      role: 'platform_admin',
      active: true,
    }).session(session);
    if (!assignee)
      throw httpError(400, 'Assignee must be an active platform admin');
    const previous = ticket.assignedTo?.toString() || null;
    if (previous === userId) return null;
    ticket.assignedTo = assignee._id;
    return {
      type: 'assigned',
      from: previous,
      to: userId,
      message: `Assigned to ${assignee.name}`,
    };
  });
}
