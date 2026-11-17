import mongoose from 'mongoose';
import { z } from 'zod';
import { ticketScope, validate } from '../security.js';

const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid organisation or assignee ID');
const listSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  organisationId: objectId.optional(),
  assignee: z.union([objectId, z.literal('unassigned')]).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z
    .enum(['newest', 'oldest', 'updated', 'title', 'priority'])
    .default('newest'),
});
const contextSchema = z.object({ organisationId: objectId.optional() });
const priorityOrder = ['low', 'medium', 'high', 'urgent'];

/** Clients always use their database company; only admins can request a business context. */
export function readBusinessScope(user, query = {}) {
  const filters = validate(contextSchema, {
    organisationId:
      user.role === 'platform_admin' ? query.organisationId : undefined,
  });
  const scope = ticketScope(user);
  if (filters.organisationId)
    scope.organisationId = new mongoose.Types.ObjectId(filters.organisationId);
  return scope;
}

/** Build bounded, literal search filters without allowing the browser to replace tenant scope. */
export function readTicketQuery(user, query = {}) {
  const filters = validate(listSchema, {
    ...query,
    organisationId:
      user.role === 'platform_admin' ? query.organisationId : undefined,
    assignee: user.role === 'platform_admin' ? query.assignee : undefined,
  });
  const scope = readBusinessScope(user, filters);
  if (filters.status) scope.status = filters.status;
  if (filters.priority) scope.priority = filters.priority;
  if (filters.assignee)
    scope.assignedTo =
      filters.assignee === 'unassigned'
        ? null
        : new mongoose.Types.ObjectId(filters.assignee);
  if (filters.search) {
    const literal = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    scope.$or = [{ title: { $regex: literal, $options: 'i' } }];
    const id = filters.search.replace(/^ZT-/i, '');
    if (/^[a-f\d]{6,24}$/i.test(id)) {
      // Short displayed references use the ObjectId suffix. Keep this search inside tenant scope.
      scope.$or.push({
        $expr: {
          $regexMatch: {
            input: { $toString: '$_id' },
            regex: `${id}$`,
            options: 'i',
          },
        },
      });
    }
  }
  const sort = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    updated: { updatedAt: -1, _id: -1 },
    title: { title: 1, _id: 1 },
  }[filters.sort];
  return {
    scope,
    page: filters.page,
    sort,
    prioritySort: filters.sort === 'priority',
    priorityOrder,
  };
}
