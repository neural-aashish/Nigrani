import mongoose from 'mongoose';

export const AUDIT_ACTION_TYPES = [
  'Flagged for Investigation',
  'Clarification Requested',
  'Finding Recorded',
  'Corrective Order',
  'Cleared After Review',
];

export const AUDIT_ACTION_STATUSES = [
  'Open',
  'Awaiting Official Response',
  'Official Responded',
  'Resolved',
];

const auditActionSchema = new mongoose.Schema(
  {
    actionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    projectId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    actionType: {
      type: String,
      enum: AUDIT_ACTION_TYPES,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: AUDIT_ACTION_STATUSES,
      default: 'Open',
      index: true,
    },
    riskScoreSnapshot: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      minlength: 4,
      maxlength: 240,
    },
    details: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 2000,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    requestedByName: {
      type: String,
      trim: true,
      default: 'Auditor',
    },
    requestedByRole: {
      type: String,
      trim: true,
      default: 'auditor',
    },
    officialResponse: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    officialDocumentRef: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    respondedByName: {
      type: String,
      trim: true,
      default: '',
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    resolutionOutcome: {
      type: String,
      trim: true,
      maxlength: 800,
      default: '',
    },
    closedAt: {
      type: Date,
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

auditActionSchema.index({ projectId: 1, status: 1, createdAt: -1 });

export const AuditAction = mongoose.model('AuditAction', auditActionSchema);
