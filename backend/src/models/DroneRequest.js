import mongoose from 'mongoose';

export const DRONE_REQUEST_STATUSES = ['Requested', 'Confirmed', 'Completed', 'Cancelled'];

const droneRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DroneProvider',
      required: true,
      index: true,
    },
    providerId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    providerName: {
      type: String,
      required: true,
      trim: true,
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
    },
    projectName: {
      type: String,
      required: true,
      trim: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedByName: {
      type: String,
      required: true,
      trim: true,
    },
    requesterRole: {
      type: String,
      trim: true,
      default: 'official',
    },
    surveyStage: {
      type: String,
      enum: ['Before', 'During', 'After', 'Audit'],
      default: 'After',
    },
    preferredDate: {
      type: String,
      required: true,
      trim: true,
    },
    deliverables: {
      type: [String],
      default: ['RTK Orthophoto', 'GeoJSON Boundary'],
    },
    siteAreaHectares: {
      type: Number,
      min: 0.1,
      max: 10000,
      default: 4.5,
    },
    estimatedFeeInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    status: {
      type: String,
      enum: DRONE_REQUEST_STATUSES,
      default: 'Requested',
      index: true,
    },
    operatorContactSnapshot: {
      pilotName: { type: String, default: '' },
      contactPhone: { type: String, default: '' },
      contactEmail: { type: String, default: '' },
      dgcaUin: { type: String, default: '' },
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const DroneRequest = mongoose.model('DroneRequest', droneRequestSchema);
