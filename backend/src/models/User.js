/**
 * User Database Model (`backend/src/models/User.js`)
 *
 * Purpose:
 *   Defines the MongoDB `users` collection schema using Mongoose.
 *   Stores account credentials, investing experience level, and email verification state.
 *   Sensitive fields (`passwordHash`, `emailVerificationTokenHash`, etc.) have `select: false`
 *   and are stripped by `toPublicJSON()` so they are never accidentally sent to the frontend.
 */

import mongoose from 'mongoose';

export const EXPERIENCE_LEVELS = [
  'Beginner',
  'Learner',
  'Student / Project',
  'Experienced',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters.'],
      maxlength: [60, 'Full name must be 60 characters or fewer.'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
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
    experienceLevel: {
      type: String,
      enum: EXPERIENCE_LEVELS,
      default: 'Beginner',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    emailVerificationTokenHash: {
      type: String,
      default: null,
      select: false,
      index: true,
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    lastVerificationEmailSentAt: {
      type: Date,
      default: null,
      select: false,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    experienceLevel: this.experienceLevel,
    isEmailVerified: Boolean(this.isEmailVerified),
    emailVerifiedAt: this.emailVerifiedAt ? this.emailVerifiedAt.toISOString() : null,
    isDemo: false,
    createdAt: this.createdAt ? this.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: this.updatedAt ? this.updatedAt.toISOString() : new Date().toISOString(),
  };
};

userSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    delete ret.emailVerificationTokenHash;
    delete ret.emailVerificationExpiresAt;
    delete ret.lastVerificationEmailSentAt;
    return ret;
  },
});

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
