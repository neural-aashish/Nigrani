import mongoose from 'mongoose';

const siteDnaInspectionSchema = new mongoose.Schema(
  {
    inspectionId: {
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
    siteDnaId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    inspectionLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    stage: {
      type: String,
      enum: ['Before', 'During', 'After'],
      default: 'During',
    },
    reportedProgress: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    challenge: {
      challengeId: { type: String, trim: true, default: '' },
      promptText: { type: String, trim: true, default: '' },
      panDirection: { type: String, trim: true, default: 'left_to_right' },
      targetLandmark: { type: String, trim: true, default: '' },
      issuedAt: { type: Date, default: null },
    },
    capture: {
      imageUrl: { type: String, required: true, trim: true },
      keyframeCount: { type: Number, default: 1 },
      durationSec: { type: Number, default: 5 },
      sha256: { type: String, trim: true, default: '' },
      perceptualHash: { type: String, trim: true, default: '' },
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      gpsDriftMeters: { type: Number, default: 0 },
      deviceSensors: {
        userAgent: { type: String, trim: true, default: '' },
        hasOrientationSensor: { type: Boolean, default: false },
        panBetaDeltaDeg: { type: Number, default: null },
        captureMode: { type: String, trim: true, default: 'live_camera' },
      },
    },
    aiReport: {
      engine: { type: String, trim: true, default: 'ai-service (OpenCV ORB + Diff SiteDNA v1)' },
      orbKeypointsCount: { type: Number, default: 0 },
      orbGoodMatches: { type: Number, default: 0 },
      sceneMatchScore: { type: Number, default: 0 },
      sceneConsistent: { type: Boolean, default: true },
      liveMotionScore: { type: Number, default: 0 },
      panDetected: { type: Boolean, default: false },
      staticFramesSuspected: { type: Boolean, default: false },
      locationConsistent: { type: Boolean, default: true },
      visualChangeVsPrevPct: { type: Number, default: 0 },
      ssimScore: { type: Number, default: 0.85 },
      blurScore: { type: Number, default: 0 },
      brightness: { type: Number, default: 0 },
      evidenceReliability: {
        type: String,
        enum: ['High', 'Moderate', 'Needs Review', 'Uncertain'],
        default: 'Moderate',
      },
      findings: { type: [String], default: [] },
      caveatNote: { type: String, trim: true, default: '' },
      diffOverlayDataUrl: { type: String, trim: true, default: '' },
    },
    auditorDecision: {
      status: {
        type: String,
        enum: ['Unreviewed', 'Verified', 'Flagged', 'Uncertain'],
        default: 'Unreviewed',
      },
      note: { type: String, trim: true, maxlength: 600, default: '' },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedByName: { type: String, trim: true, default: '' },
      reviewedAt: { type: Date, default: null },
    },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedByName: { type: String, trim: true, default: 'Field Officer' },
    capturedAt: { type: Date, default: Date.now, index: true },
    isDemoData: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
  }
);

siteDnaInspectionSchema.index({ projectId: 1, capturedAt: 1 });

export const SiteDnaInspection = mongoose.model('SiteDnaInspection', siteDnaInspectionSchema);
