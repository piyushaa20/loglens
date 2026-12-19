import mongoose from 'mongoose';

export const SEVERITIES = ['critical', 'error', 'warning', 'info'];
export const STATUSES = ['open', 'investigating', 'resolved', 'ignored'];
export const ENVIRONMENTS = ['production', 'staging', 'development'];

const noteSchema = new mongoose.Schema(
  {
    author: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const activitySchema = new mongoose.Schema(
  {
    actor: { type: String, required: true, trim: true, maxlength: 80 },
    action: { type: String, required: true, trim: true, maxlength: 240 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const issueSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    fingerprint: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    normalizedMessage: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      index: true,
    },
    errorType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'error',
      index: true,
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'open',
      index: true,
    },
    environments: {
      type: [String],
      default: [],
    },
    introducedInRelease: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    releases: {
      type: [String],
      default: [],
    },
    occurrenceCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    regressionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    firstSeen: {
      type: Date,
      default: Date.now,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
      index: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    sampleStackTrace: {
      type: String,
      maxlength: 12000,
      default: '',
    },
    notes: {
      type: [noteSchema],
      default: [],
    },
    activityLog: {
      type: [activitySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

issueSchema.index({ projectId: 1, fingerprint: 1 }, { unique: true });
issueSchema.index({ projectId: 1, status: 1, lastSeen: -1 });
issueSchema.index({ projectId: 1, service: 1, severity: 1, lastSeen: -1 });
issueSchema.index({ projectId: 1, introducedInRelease: 1 });

export const Issue = mongoose.model('Issue', issueSchema);
