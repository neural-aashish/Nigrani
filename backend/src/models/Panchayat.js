import mongoose from 'mongoose';

const panchayatSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    block: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    district: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'Rajasthan',
    },
    population: {
      type: Number,
      min: 0,
      default: 0,
    },
    centerCoordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [75.7873, 26.9124],
      },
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

panchayatSchema.index({ name: 1, block: 1, district: 1, state: 1 }, { unique: true });
panchayatSchema.index({ centerCoordinates: '2dsphere' });

export const Panchayat = mongoose.model('Panchayat', panchayatSchema);
