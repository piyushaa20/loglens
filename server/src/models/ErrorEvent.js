import mongoose from 'mongoose';
import { ENVIRONMENTS, SEVERITIES } from './Issue.js';

const errorEventSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      index: true,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      index: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'production',
      index: true,
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'error',
      index: true,
    },
    release: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
      index: true,
    },
    errorType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    stackTrace: {
      type: String,
      default: '',
      maxlength: 12000,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

errorEventSchema.index({ issueId: 1, timestamp: -1 });
errorEventSchema.index({ projectId: 1, timestamp: -1 });

export const ErrorEvent = mongoose.model('ErrorEvent', errorEventSchema);
