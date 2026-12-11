import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, value) {
        delete value.passwordHash
        delete value.__v
        return value
      },
    },
    toObject: {
      transform(doc, value) {
        delete value.passwordHash
        delete value.__v
        return value
      },
    },
  },
)

export const User = mongoose.models.User || mongoose.model('User', userSchema)
