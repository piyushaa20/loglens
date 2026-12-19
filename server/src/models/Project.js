import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    platform: {
      type: String,
      enum: ['node', 'react', 'python', 'go', 'java', 'general'],
      default: 'node',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    apiKeyPrefix: {
      type: String,
      required: true,
    },
    apiKeyHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
      select: false,
    },
    apiKeyLastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

projectSchema.index({ ownerId: 1, slug: 1 }, { unique: true });

export const Project = mongoose.model('Project', projectSchema);
