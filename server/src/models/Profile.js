import mongoose from 'mongoose';
import {
  EDUCATION_VALUES,
  GENDER_VALUES,
  INTENTION_VALUES,
  INTERESTS,
  LIFESTYLE,
  MARITAL_VALUES,
  RELIGION_VALUES,
  STATE_NAMES,
} from '../utils/constants.js';

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, maxlength: 500 },
    filename: { type: String, required: true, maxlength: 255 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    isPrimary: { type: Boolean, default: false },
    width: Number,
    height: Number,
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const lifestyleSchema = new mongoose.Schema(
  {
    smoking: { type: String, enum: LIFESTYLE.smoking },
    drinking: { type: String, enum: LIFESTYLE.drinking },
    exercise: { type: String, enum: LIFESTYLE.exercise },
    children: { type: String, enum: LIFESTYLE.children },
    diet: { type: String, enum: LIFESTYLE.diet },
  },
  { _id: false }
);

const preferencesSchema = new mongoose.Schema(
  {
    ageMin: { type: Number, min: 18, max: 99, default: 24 },
    ageMax: { type: Number, min: 18, max: 100, default: 40 },
    gender: { type: String, enum: ['men', 'women', 'everyone'], default: 'everyone' },
    states: { type: [String], default: [] },
    cities: { type: [String], default: [] },
    religions: { type: [String], default: [] },
    education: { type: [String], default: [] },
    intentions: { type: [String], default: [] },
  },
  { _id: false }
);

const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    firstName: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    lastName: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    dob: { type: Date, required: true },
    gender: { type: String, required: true, enum: GENDER_VALUES },
    state: { type: String, required: true, enum: STATE_NAMES },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    occupation: { type: String, required: true, trim: true, maxlength: 80 },
    education: { type: String, required: true, enum: EDUCATION_VALUES },
    religion: { type: String, enum: RELIGION_VALUES, default: 'prefer-not-say' },
    maritalStatus: { type: String, required: true, enum: MARITAL_VALUES },
    bio: { type: String, required: true, minlength: 30, maxlength: 600 },
    interests: {
      type: [{ type: String, enum: INTERESTS }],
      validate: {
        validator: (value) => Array.isArray(value) && value.length >= 1 && value.length <= 8,
        message: 'Choose between 1 and 8 interests.',
      },
      required: true,
    },
    // Members may look for more than one thing. The plural field is the source
    // of truth; the legacy singular field stays in sync for older clients.
    relationshipIntents: {
      type: [{ type: String, enum: INTENTION_VALUES }],
      default: undefined,
      validate: {
        validator(value) {
          return (Array.isArray(value) && value.length > 0) || Boolean(this.relationshipIntent);
        },
        message: 'Choose at least one relationship intention.',
      },
    },
    relationshipIntent: { type: String, enum: INTENTION_VALUES },
    heightCm: { type: Number, min: 120, max: 230, default: null },
    lifestyle: { type: lifestyleSchema, default: () => ({}) },
    preferences: { type: preferencesSchema, default: () => ({}) },
    photos: {
      type: [photoSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 6,
        message: 'You can upload up to 6 photos.',
      },
      default: [],
    },
    verification: {
      status: { type: String, enum: ['unverified', 'pending', 'verified'], default: 'unverified' },
      reviewedAt: { type: Date, default: null },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    visibility: {
      discoverable: { type: Boolean, default: true },
      showOnlineStatus: { type: Boolean, default: true },
    },
    moderationStatus: { type: String, enum: ['active', 'hidden'], default: 'active', index: true },
    profileViews: { type: Number, default: 0, min: 0 },
    boostedUntil: { type: Date, default: null },
    lastActiveAt: { type: Date, default: Date.now },
    completion: { type: Number, min: 0, max: 100, default: 80 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

profileSchema.virtual('age').get(function age() {
  if (!this.dob) return null;
  const now = new Date();
  const dob = new Date(this.dob);
  let value = now.getUTCFullYear() - dob.getUTCFullYear();
  const month = now.getUTCMonth() - dob.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < dob.getUTCDate())) value -= 1;
  return value;
});

profileSchema.virtual('fullName').get(function fullName() {
  return [this.firstName, this.lastName].filter(Boolean).join(' ');
});

profileSchema.pre('save', function syncRelationshipIntentions(next) {
  const intents = Array.isArray(this.relationshipIntents) ? this.relationshipIntents : [];
  if (intents.length) {
    if (!this.relationshipIntent || !intents.includes(this.relationshipIntent)) {
      this.relationshipIntent = intents[0];
    }
  } else if (this.relationshipIntent) {
    this.relationshipIntents = [this.relationshipIntent];
  }
  next();
});

profileSchema.methods.primaryPhoto = function primaryPhoto({ includeUnapproved = false } = {}) {
  const acceptable = (photo) => includeUnapproved || photo.status === 'approved';
  return (
    this.photos.find((photo) => photo.isPrimary && acceptable(photo)) ||
    this.photos.find(acceptable) ||
    null
  );
};

profileSchema.index({ gender: 1, state: 1, dob: 1 });
profileSchema.index({ state: 1, city: 1 });
profileSchema.index({ interests: 1 });
profileSchema.index({ relationshipIntents: 1 });
profileSchema.index({ moderationStatus: 1, state: 1 });
profileSchema.index({ firstName: 'text', lastName: 'text', bio: 'text', occupation: 'text' });

export default mongoose.models.Profile || mongoose.model('Profile', profileSchema);
