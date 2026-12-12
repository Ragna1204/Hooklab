import mongoose from 'mongoose'

const webhookRequestSchema = new mongoose.Schema(
  {
    endpointRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      immutable: true,
    },
    method: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 1,
      maxlength: 32,
    },
    originalUrl: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 8192,
    },
    query: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: () => ({}),
    },
    redactedHeaders: {
      type: Map,
      of: String,
      required: true,
      default: () => new Map(),
    },
    rawBody: {
      type: Buffer,
      required: true,
    },
    bodyByteLength: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator(value) {
          return Number.isInteger(value) && Buffer.isBuffer(this.rawBody) && value === this.rawBody.length
        },
        message: 'Body byte length must match raw body length',
      },
    },
    contentType: {
      type: String,
      default: null,
    },
    receivedAt: {
      type: Date,
      required: true,
      immutable: true,
      default: Date.now,
    },
  },
  { timestamps: true },
)

webhookRequestSchema.index({ endpointRef: 1, createdAt: -1 })

export const WebhookRequest =
  mongoose.models.WebhookRequest ||
  mongoose.model('WebhookRequest', webhookRequestSchema)
