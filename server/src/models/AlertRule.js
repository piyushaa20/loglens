import mongoose from 'mongoose';
import { SEVERITIES } from './Issue.js';

export const TRIGGER_TYPES = ['new_issue', 'regression', 'threshold'];

const alertRuleSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    triggerType: {
      type: String,
      enum: TRIGGER_TYPES,
      required: true,
    },
    severityFilter: {
      type: [String],
      enum: SEVERITIES,
      default: ['critical', 'error'],
    },
    thresholdCount: {
      type: Number,
      default: 5,
      min: 1,
      max: 10000,
    },
    windowMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 1440,
    },
    cooldownMinutes: {
      type: Number,
      default: 30,
      min: 1,
      max: 1440,
    },
    webhookUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    lastTriggeredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const AlertRule = mongoose.model('AlertRule', alertRuleSchema);
