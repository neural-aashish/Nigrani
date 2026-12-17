import mongoose from 'mongoose';

export const COMPLAINT_CATEGORIES = [
  'Quality Defect',
  'Work Stalled / Not Started',
  'Overbilling / Fund Irregularity',
  'Duplicate / Fake Evidence',
  'Schedule Delay',
  'Safety / Access Issue',
];

export const COMPLAINT_STATUSES = [
  'Open',
  'Under Investigation',
  'Action Taken',
  'Dismissed',
];

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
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
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    citizenName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    citizenContact: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
    },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1500,
    },
    locationNote: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: 'Open',
      index: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 800,
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedByName: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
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

complaintSchema.index({ projectId: 1, status: 1, createdAt: -1 });

export const Complaint = mongoose.model('Complaint', complaintSchema);
