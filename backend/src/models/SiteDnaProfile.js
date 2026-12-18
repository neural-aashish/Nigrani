import mongoose from 'mongoose';

const siteDnaBaselineImageSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: 'Baseline Angle' },
    imageUrl: { type: String, required: true, trim: true },
    width: { type: Number, default: 400 },
    height: { type: Number, default: 300 },
    sha256: { type: String, trim: true, default: '' },
    perceptualHash: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const siteDnaProfileSchema = new mongoose.Schema(
  {
    siteDnaId: {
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
      unique: true,
      index: true,
    },
    projectId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    fingerprintHash: { type: String, required: true, trim: true },
    orbKeypointsCount: { type: Number, default: 0 },
    orbDescriptorsBase64: { type: String, default: '' },
    perceptualHash: { type: String, trim: true, default: '' },
    sha256: { type: String, trim: true, default: '' },
    landmarkFeatures: { type: [String], default: [] },
    baselineImages: { type: [siteDnaBaselineImageSchema], default: [] },
    baselineMetrics: {
      blurScore: { type: Number, default: 0 },
      brightness: { type: Number, default: 0 },
      contrast: { type: Number, default: 0 },
      edgeDensity: { type: Number, default: 0 },
      linearGeometryCount: { type: Number, default: 0 },
      engine: { type: String, default: 'ai-service (OpenCV ORB SiteDNA v1)' },
    },
    locationSnapshot: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      boundaryRadiusMeters: { type: Number, default: 100 },
      exactLocation: { type: String, trim: true, default: '' },
    },
    registeredByName: { type: String, trim: true, default: 'Site Engineer' },
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    version: { type: Number, default: 1 },
    isDemoData: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
  }
);

export const SiteDnaProfile = mongoose.model('SiteDnaProfile', siteDnaProfileSchema);
