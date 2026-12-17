import mongoose from 'mongoose';

const trancheSchema = new mongoose.Schema(
  {
    trancheNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    releaseDate: {
      type: Date,
      required: true,
    },
    referenceNumber: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const revisionSchema = new mongoose.Schema(
  {
    previousSanctioned: { type: Number, required: true, min: 0 },
    newSanctioned: { type: Number, required: true, min: 0 },
    previousReleased: { type: Number, required: true, min: 0 },
    newReleased: { type: Number, required: true, min: 0 },
    previousExpenditure: { type: Number, required: true, min: 0 },
    newExpenditure: { type: Number, required: true, min: 0 },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const budgetSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      unique: true,
      index: true,
    },
    financialYear: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '2026-27',
    },
    sanctionedAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    releasedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reportedExpenditure: {
      type: Number,
      default: 0,
      min: 0,
    },
    tranches: {
      type: [trancheSchema],
      default: [],
    },
    revisions: {
      type: [revisionSchema],
      default: [],
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Budget = mongoose.model('Budget', budgetSchema);
