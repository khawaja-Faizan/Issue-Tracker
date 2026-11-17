import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { Organisation, User, Ticket } from '../models.js';
import { requireAuth, requireAdmin, validate } from '../security.js';
import {
  companySchema,
  createCustomer,
  resendActivation,
} from '../services/accounts.js';
import { activationDelivery as configuredDelivery } from '../services/activationDelivery.js';

export function createCompanyRoutes({ activationDelivery } = {}) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many provisioning attempts; try later' },
  });
  const delivery = () =>
    activationDelivery === undefined
      ? configuredDelivery()
      : activationDelivery;
  router.get(
    '/companies',
    requireAuth,
    requireAdmin,
    async (req, res, next) => {
      try {
        const input = validate(
          z.object({
            search: z.string().trim().max(100).default(''),
            page: z.coerce.number().int().min(1).max(100000).default(1),
          }),
          req.query,
        );
        const literal = input.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scope = input.search
          ? { name: { $regex: literal, $options: 'i' } }
          : {};
        const [companies, total] = await Promise.all([
          Organisation.find(scope)
            .select('name createdAt')
            .sort({ createdAt: -1, _id: -1 })
            .skip((input.page - 1) * 20)
            .limit(20)
            .lean(),
          Organisation.countDocuments(scope),
        ]);
        const ids = companies.map((company) => company._id);
        // Aggregate only the visible page rather than loading every contact or ticket into memory.
        const [clients, tickets] = await Promise.all([
          User.aggregate([
            { $match: { organisationId: { $in: ids }, role: 'client_user' } },
            {
              $group: {
                _id: '$organisationId',
                count: { $sum: 1 },
                pending: {
                  $push: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$active', false] },
                          { $eq: ['$activationPending', true] },
                        ],
                      },
                      '$_id',
                      null,
                    ],
                  },
                },
              },
            },
          ]),
          Ticket.aggregate([
            { $match: { organisationId: { $in: ids } } },
            { $group: { _id: '$organisationId', count: { $sum: 1 } } },
          ]),
        ]);
        res.json({
          companies: companies.map((company) => {
            const client = clients.find(
              (group) => String(group._id) === String(company._id),
            );
            return {
              ...company,
              clientCount: client?.count || 0,
              ticketCount:
                tickets.find(
                  (group) => String(group._id) === String(company._id),
                )?.count || 0,
              pendingClientIds: (client?.pending || []).filter(Boolean),
            };
          }),
          total,
          page: input.page,
        });
      } catch (error) {
        next(error);
      }
    },
  );
  router.post(
    '/companies',
    requireAuth,
    requireAdmin,
    limiter,
    async (req, res, next) => {
      try {
        const input = validate(companySchema, req.body);
        const result = await createCustomer(input, delivery());
        res.status(201).json({
          organisation: {
            _id: result.organisation._id,
            name: result.organisation.name,
          },
          user: {
            id: result.user._id,
            name: result.user.name,
            email: result.user.email,
            active: false,
          },
          activationStatus: result.activationStatus,
          ...(result.activationLink
            ? { activationLink: result.activationLink }
            : {}),
        });
      } catch (error) {
        next(error);
      }
    },
  );
  router.post(
    '/users/:id/activation',
    requireAuth,
    requireAdmin,
    limiter,
    async (req, res, next) => {
      try {
        if (!mongoose.isValidObjectId(req.params.id))
          return res
            .status(404)
            .json({ error: 'Pending client account not found' });
        validate(z.object({}).strict(), req.body);
        res.json(await resendActivation(req.params.id, delivery()));
      } catch (error) {
        next(error);
      }
    },
  );
  return router;
}
