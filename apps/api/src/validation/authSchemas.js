import { z } from 'zod'

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase())

const passwordSchema = z
  .string()
  .min(8)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
    message: 'Password must be 72 bytes or fewer',
  })

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
      message: 'Password must be 72 bytes or fewer',
    }),
})
