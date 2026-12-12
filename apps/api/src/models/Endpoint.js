import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'

const endpointSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    endpointId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => randomBytes(32).toString('base64url'),
    },
    active: {
      type: Boolean,
      required: true,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

export const Endpoint =
  mongoose.models.Endpoint || mongoose.model('Endpoint', endpointSchema)
