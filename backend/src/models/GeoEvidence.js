import mongoose from 'mongoose';

export const EVIDENCE_STAGES = ['Before', 'During', 'After'];
export const AI_VERDICTS = [
  'Verified Match',
  'Duplicate Detected',
  'Coordinate Drift',
  'Blurry / Low Quality',
  'Progress Mismatch',
  'Pending Review',
];
export const AUDITOR_REVIEW_STATUSES = ['Unreviewed', 'Verified', 'Flagged'];

const geoEvidenceSchema = new mongoose.Schema(
  {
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    stage: {
      type: String,
      enum: EVIDENCE_STAGES,
      default: 'During',
      index: true,
    },
    satellitePass: {
      provider: {
        type: String,
        trim: true,
        default: 'Simulated Sentinel-2 / Cartosat Orthophoto (Demo)',
      },
      resolutionLabel: {
        type: String,
        trim: true,
        default: '0.5 m / px · Nadir Orthophoto',
      },
      beforeCapturedAt: { type: Date, default: null },
      afterCapturedAt: { type: Date, default: null },
      beforeImageUrl: { type: String, required: true, trim: true },
      afterImageUrl: { type: String, required: true, trim: true },
      beforeImageWidth: { type: Number, default: 1024 },
      beforeImageHeight: { type: Number, default: 1024 },
      afterImageWidth: { type: Number, default: 1024 },
      afterImageHeight: { type: Number, default: 1024 },
      cloudCoverPct: { type: Number, min: 0, max: 100, default: 2.4 },
      changeDetectionScore: { type: Number, min: 0, max: 100, default: 78 },
      footprintPolygon: {
        type: [[Number]],
        default: () => [
          [22, 24],
          [78, 22],
          [82, 76],
          [20, 78],
        ],
      },
    },
    fieldPhoto: {
      imageUrl: { type: String, required: true, trim: true },
      imageWidth: { type: Number, default: 1200 },
      imageHeight: { type: Number, default: 900 },
      capturedAt: { type: Date, required: true, default: Date.now },
      deviceModel: {
        type: String,
        trim: true,
        default: 'Field Inspection Android · EXIF GPS v2.3',
      },
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      compassBearingDeg: { type: Number, min: 0, max: 360, default: 142 },
      altitudeMeters: { type: Number, default: 362 },
      gpsDriftMeters: { type: Number, min: 0, default: 4.5 },
      sha256Checksum: { type: String, required: true, trim: true },
      perceptualHash: { type: String, required: true, trim: true },
      pinPercent: {
        type: [Number],
        default: () => [50, 50],
      },
    },
    aiScreening: {
      verdict: {
        type: String,
        enum: AI_VERDICTS,
        default: 'Pending Review',
      },
      authenticityScore: { type: Number, min: 0, max: 100, default: 86 },
      blurScore: { type: Number, default: null },
      ssimScore: { type: Number, min: 0, max: 1, default: 0.84 },
      duplicateMatchFound: { type: Boolean, default: false },
      matchedProjectId: { type: String, trim: true, default: '' },
      matchedRecordId: { type: String, trim: true, default: '' },
      similarityPct: { type: Number, min: 0, max: 100, default: 0 },
      exifDetected: { type: Boolean, default: false },
      engine: { type: String, trim: true, default: 'Nigrani AI Screening' },
      findings: { type: [String], default: [] },
      notes: { type: String, trim: true, maxlength: 800, default: '' },
      beforeAfterComparison: {
        baselineProvided: { type: Boolean, default: false },
        baselineRecordId: { type: String, trim: true, default: '' },
        histogramSimilarityPct: { type: Number, default: null },
        structuralChangePct: { type: Number, default: null },
        assessment: { type: String, trim: true, default: '' },
      },
    },
    supportingDocument: {
      title: { type: String, trim: true, maxlength: 160, default: '' },
      documentType: { type: String, trim: true, maxlength: 80, default: '' },
      referenceNumber: { type: String, trim: true, maxlength: 80, default: '' },
      fileName: { type: String, trim: true, maxlength: 160, default: '' },
    },
    auditorReview: {
      status: {
        type: String,
        enum: AUDITOR_REVIEW_STATUSES,
        default: 'Unreviewed',
      },
      note: { type: String, trim: true, maxlength: 600, default: '' },
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      reviewedByName: { type: String, trim: true, default: '' },
      reviewedAt: { type: Date, default: null },
    },
    isDemoData: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

geoEvidenceSchema.index({ projectId: 1, stage: 1 });

export const GeoEvidence = mongoose.model('GeoEvidence', geoEvidenceSchema);
