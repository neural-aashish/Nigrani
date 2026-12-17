import mongoose from 'mongoose';

export const DRONE_CAPABILITIES = [
  'RTK Orthophoto',
  'Corridor LiDAR',
  'Thermal Seepage',
  'Volumetric Audit',
  'Before/After Aerial Video',
];

export const DRONE_AVAILABILITY = ['Available', 'Booked', 'On Standby'];

const droneProviderSchema = new mongoose.Schema(
  {
    providerId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    pilotName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    dgcaUin: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    rpcNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: 40,
    },
    equipmentModel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    accuracyLabel: {
      type: String,
      trim: true,
      default: '1.5 cm/px RTK',
    },
    districts: {
      type: [String],
      default: [],
      index: true,
    },
    capabilities: {
      type: [String],
      enum: DRONE_CAPABILITIES,
      default: ['RTK Orthophoto'],
    },
    dailyRateInr: {
      type: Number,
      required: true,
      min: 1000,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 24,
    },
    contactEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    availabilityStatus: {
      type: String,
      enum: DRONE_AVAILABILITY,
      default: 'Available',
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: 4.8,
    },
    completedSurveys: {
      type: Number,
      min: 0,
      default: 0,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const DroneProvider = mongoose.model('DroneProvider', droneProviderSchema);
