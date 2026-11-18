import { z } from 'zod';
import mongoose from 'mongoose';
// Strict schemas reject unexpected fields instead of silently accepting them.
// Ticket input deliberately excludes organisationId: clients cannot choose a company.
export const loginSchema = z
  .object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(256),
  })
  .strict();

export const ticketSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(5000),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  })
  .strict();

export const updateSchema = z
  .object({ status: z.enum(['open', 'in_progress', 'resolved', 'closed']) })
  .strict();

export const assignSchema = z
  .object({
    userId: z
      .string()
      .refine(mongoose.isValidObjectId, 'Invalid user ID')
      .nullable(),
  })
  .strict();

export const noteSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    visibility: z.enum(['public', 'internal']).default('public'),
  })
  .strict();

// Clients cannot submit visibility, author, role or company fields with a public comment.
export const commentSchema = z
  .object({ message: z.string().trim().min(1).max(2000) })
  .strict();
/** Parse untrusted request input and turn validation failures into HTTP 400 errors. */
export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const err = new Error(result.error.issues.map((x) => x.message).join('; '));
    err.status = 400;
    throw err;
  }
  return result.data;
}

/** Require both a stored session and the active user loaded by loadSessionUser. */
export function requireAuth(req, res, next) {
  if (!req.session?.userId || !req.user)
    return res.status(401).json({ error: 'Authentication required' });
  next();
}

/** Protect management endpoints even when a client calls them directly outside the UI. */
export function requireAdmin(req, res, next) {
  if (req.user.role !== 'platform_admin')
    return res.status(403).json({ error: 'Admin access required' });
  next();
}

/**
 * Restrict MongoDB queries to the logged-in user's company.
 * req.user comes from the database via loadSessionUser, never from browser input.
 * Clients share tickets within their company; platform admins can see all companies.
 * @param {object} user Authenticated database user.
 * @returns {object} MongoDB filter to merge into ticket queries.
 */

export function ticketScope(user) {
  // An empty filter intentionally gives platform admins a cross-company view.
  if (user.role === 'platform_admin') return {};
  // Fail closed for legacy or damaged client accounts without a tenant.
  if (user.role !== 'client_user' || !user.organisationId) {
    const error = new Error('Client organisation required');
    error.status = 403;
    throw error;
  }
  // Company A users always get Company A's ID, even if they request Company B's ID.
  return { organisationId: user.organisationId };
}

/** Treat malformed ticket IDs as missing resources instead of exposing database cast errors. */
export function validId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ error: 'Ticket not found' });
  next();
}

/**
 * Reject browser writes from untrusted sites using Origin, Fetch Metadata and strict content-type checks.
 * This policy assumes the documented same-origin deployment and SameSite=Lax cookies.
 */
export function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // Fetch Metadata also rejects cross-site requests that omit Origin.
  if (req.get('Sec-Fetch-Site') === 'cross-site')
    return res.status(403).json({ error: 'Cross-site request rejected' });
  const origin = req.get('Origin');
  const allowed = process.env.WEB_ORIGIN || 'http://localhost:5173';
  if (origin && origin !== allowed)
    return res.status(403).json({ error: 'Untrusted request origin' });
  // Multipart is a browser-simple content type: require an exact trusted Origin,
  // and allow it only for ticket creation/replies. Authorization precedes file parsing.
  if (
    req.is('multipart/form-data') &&
    req.method === 'POST' &&
    /^\/(?:tickets|tickets\/[a-f\d]{24}\/(?:comments|notes)|companies\/[a-f\d]{24}\/tickets)$/i.test(
      req.path,
    ) &&
    origin === allowed
  )
    return next();
  // JSON-only writes also reject HTML form submissions; requests without Origin still need JSON.
  if (!req.is('application/json'))
    return res.status(403).json({ error: 'JSON request required' });
  next();
}
