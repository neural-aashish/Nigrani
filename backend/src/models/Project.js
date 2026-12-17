import mongoose from 'mongoose';

export const PROJECT_CATEGORIES = [
  'Roads and bridges',
  'Drainage and sanitation',
  'Drinking water infrastructure',
  'Schools and educational buildings',
  'Community centres',
  'Public health facilities',
  'Streetlights',
  'Water tanks and reservoirs',
];

export const PROJECT_STATUSES = [
  'Draft',
  'Submitted',
  'Approved',
  'Not Started',
  'In Progress',
  'Delayed',
  'Pending Verification',
  'Completed',
  'Flagged for Review',
  'Closed',
];

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: {
      type: String,
      enum: [...PROJECT_STATUSES, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: PROJECT_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByRole: {
      type: String,
      default: 'system',
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    physicalProgressAtChange: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const supportingDocumentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    documentType: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Work Order',
    },
    referenceNumber: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    fileName: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    mimeType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    fileDataUrl: {
      type: String,
      default: '',
    },
    url: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    latitude: {
      type: Number,
      default: null,
    },
    longitude: {
      type: Number,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000,
    },
    category: {
      type: String,
      enum: PROJECT_CATEGORIES,
      required: true,
      index: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: 'Rajasthan',
    },
    district: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    block: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    gramPanchayat: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    village: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    exactLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    panchayat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Panchayat',
      default: null,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator(coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Coordinates must be [longitude, latitude] within valid bounds',
        },
      },
    },
    boundary: {
      type: {
        type: String,
        enum: ['Polygon', 'MultiPolygon'],
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed,
      },
    },
    contractor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contractor',
      default: null,
    },
    contractorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    contractorDetails: {
      registrationNumber: { type: String, trim: true, maxlength: 80, default: '' },
      contactPerson: { type: String, trim: true, maxlength: 120, default: '' },
      phone: { type: String, trim: true, maxlength: 25, default: '' },
      address: { type: String, trim: true, maxlength: 300, default: '' },
    },
    sanctionedBudget: {
      type: Number,
      required: true,
      min: 0,
    },
    fundsReleased: {
      type: Number,
      default: 0,
      min: 0,
    },
    reportedExpenditure: {
      type: Number,
      default: 0,
      min: 0,
    },
    physicalProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    startDate: {
      type: Date,
      required: true,
    },
    expectedCompletionDate: {
      type: Date,
      required: true,
    },
    actualCompletionDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Draft',
      index: true,
    },
    supportingDocuments: {
      type: [supportingDocumentSchema],
      default: [],
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    assignedAuditor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    isDemoData: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ location: '2dsphere' });
projectSchema.index({ district: 1, gramPanchayat: 1, status: 1 });
projectSchema.index({ category: 1, status: 1 });
projectSchema.index({
  projectId: 'text',
  name: 'text',
  village: 'text',
  gramPanchayat: 'text',
  district: 'text',
  contractorName: 'text',
});

export const Project = mongoose.model('Project', projectSchema);
