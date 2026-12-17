import mongoose from 'mongoose';

export const USER_ROLES = ['official', 'auditor', 'citizen', 'admin'];
export const ACCOUNT_STATUSES = ['pending', 'active', 'suspended', 'rejected'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'citizen',
      index: true,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    assignedDistricts: {
      type: [String],
      default: [],
    },
    assignedPanchayats: {
      type: [String],
      default: [],
    },
    accountStatus: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'active',
      index: true,
    },
    approvalNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
    },
    isDemoAccount: {
      type: Boolean,
      default: false,
    },
    demoAccessId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
      default: undefined,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.emailVerificationTokenHash;
        delete ret.passwordResetTokenHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, accountStatus: 1 });
userSchema.index({ name: 'text', email: 'text', department: 'text' });

export const User = mongoose.model('User', userSchema);
