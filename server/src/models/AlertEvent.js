import mongoose from 'mongoose';
import { SEVERITIES } from './Issue.js';
import { TRIGGER_TYPES } from './AlertRule.js';

const alertEventSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    ruleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AlertRule',
      required: true,
      index: true,
    },
    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      index: true,
    },
    ruleName: {
      type: String,
      required: true,
      trim: true,
    },
    triggerType: {
      type: String,
      enum: TRIGGER_TYPES,
      required: true,
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'error',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ['firing', 'acknowledged', 'resolved'],
      default: 'firing',
      index: true,
    },
    webhookStatus: {
      type: String,
      enum: ['none', 'sent', 'failed'],
      default: 'none',
    },
    triggeredAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const AlertEvent = mongoose.model('AlertEvent', alertEventSchema);
