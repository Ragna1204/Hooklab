import { z } from 'zod'

const endpointName = z.string().trim().min(1).max(100)

export const createEndpointSchema = z.object({
  name: endpointName,
})

export const updateEndpointSchema = z
  .object({
    name: endpointName.optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one endpoint property must be provided',
  })

export const endpointIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Endpoint id is invalid')
