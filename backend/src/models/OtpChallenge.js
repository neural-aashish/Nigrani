import mongoose from 'mongoose';

const otpChallengeSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, enum: ['login', 'register'], required: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    attempts: { type: Number, default: 0, min: 0, max: 5 },
    lastSentAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

otpChallengeSchema.index({ email: 1, purpose: 1 }, { unique: true });

export const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);
