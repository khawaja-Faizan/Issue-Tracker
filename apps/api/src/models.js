import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const options = { timestamps: true };
const organisationSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    // Sparse avoids rewriting legacy companies; new provisioning always supplies this key.
    nameKey: { type: String, unique: true, sparse: true, select: false },
  },
  options,
);
const userSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: null,
      // Client accounts need a company; platform admins operate across companies.
      required() {
        return this.role === 'client_user';
      },
    },
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    // Excluded from normal reads; only the login query explicitly selects the hash.
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['platform_admin', 'client_user'],
      required: true,
    },
    active: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
    activationPending: { type: Boolean, default: false },
  },
  options,
);
userSchema.index({ organisationId: 1, role: 1 });

const ticketSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 5000 },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    // Archiving removes a card from the active admin board without deleting client history.
    archivedAt: { type: Date, default: null },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed'],
      default: 'open',
    },
  },
  options,
);
// Company queues and status filters match these compound indexes.
ticketSchema.index({ organisationId: 1, createdAt: -1 });
ticketSchema.index({
  organisationId: 1,
  archivedAt: 1,
  status: 1,
  createdAt: -1,
});
ticketSchema.index({ status: 1, createdAt: -1 });
// Activities repeat organisationId so history queries can enforce company scope too.
// Ticket services commit state changes and their matching activity in one transaction.
const activitySchema = new Schema(
  {
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    // Snapshot the author's role at posting time, even if their account changes later.
    actorRole: {
      type: String,
      enum: ['platform_admin', 'client_user'],
      immutable: true,
    },
    type: {
      type: String,
      enum: [
        'created',
        'status_changed',
        'assigned',
        'comment',
        'archived',
        'restored',
      ],
      required: true,
    },
    message: { type: String, default: '', maxlength: 2000, immutable: true },
    from: { type: String, default: null },
    to: { type: String, default: null },
    visibility: {
      type: String,
      enum: ['public', 'internal'],
      default: 'public',
    },
  },
  options,
);
// Support reading one ticket's history in chronological order.
activitySchema.index({ ticketId: 1, createdAt: 1 });
export const Organisation = model('Organisation', organisationSchema);
export const User = model('User', userSchema);
export const Ticket = model('Ticket', ticketSchema);
export const TicketActivity = model('TicketActivity', activitySchema);

// One persisted row per recipient/event provides offline delivery and idempotent creation.
const notificationSchema = new Schema(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      immutable: true,
    },
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      immutable: true,
    },
    eventKey: { type: String, required: true, immutable: true },
    type: {
      type: String,
      enum: [
        'ticket_created',
        'client_comment',
        'admin_reply',
        'status_changed',
      ],
      required: true,
      immutable: true,
    },
    ticketTitle: { type: String, required: true, immutable: true },
    companyName: { type: String, required: true, immutable: true },
    readAt: { type: Date, default: null },
  },
  options,
);
notificationSchema.index({ recipientId: 1, eventKey: 1 }, { unique: true });
notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 });
export const Notification = model('Notification', notificationSchema);

// Store only a digest; TTL cleanup supplements explicit expiration checks in activation.
const activationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
  },
  options,
);
activationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AccountActivation = model('AccountActivation', activationSchema);

// Separate bounded binary documents keep ticket lists light and participate in ticket transactions.
const imageSchema = new Schema(
  {
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      immutable: true,
    },
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      immutable: true,
    },
    // Existing image documents have no activityId/kind and remain public ticket-level images.
    activityId: {
      type: Schema.Types.ObjectId,
      ref: 'TicketActivity',
      default: null,
      immutable: true,
    },
    kind: {
      type: String,
      enum: ['image', 'video', 'file'],
      default: 'image',
      immutable: true,
    },
    name: { type: String, required: true, maxlength: 120, immutable: true },
    contentType: {
      type: String,
      enum: [
        'image/webp',
        'video/mp4',
        'video/webm',
        'application/pdf',
        'text/plain',
      ],
      required: true,
      immutable: true,
    },
    size: { type: Number, required: true, max: 10 * 1024 * 1024 },
    width: { type: Number },
    height: { type: Number },
    data: { type: Buffer, required: true, select: false, immutable: true },
  },
  { timestamps: true },
);
imageSchema.index({ ticketId: 1, organisationId: 1 });
imageSchema.index({ ticketId: 1, activityId: 1, organisationId: 1 });
// Preserve the existing collection/model so deployed images need no migration.
export const TicketImage = model('TicketImage', imageSchema);
