import { z } from 'zod';

const MAX_VEHICLE_YEAR = new Date().getFullYear() + 1;

export const vehiclePlateParamSchema = z.object({
  plate: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'plate must be at least 3 characters')
    .max(15, 'plate max length is 15'),
});

export const createVehicleSchema = z.object({
  plate: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'plate must be at least 3 characters')
    .max(15, 'plate max length is 15'),
  model_id: z
    .number()
    .int('model_id must be an integer')
    .positive('model_id must be positive'),
  year: z
    .number()
    .int('year must be an integer')
    .min(1900, 'year must be >= 1900')
    .max(MAX_VEHICLE_YEAR, `year cannot exceed ${MAX_VEHICLE_YEAR}`)
    .optional()
    .nullable(),
  color: z
    .string()
    .trim()
    .max(30, 'color max length is 30')
    .optional()
    .nullable(),
});

export const updateVehicleSchema = z
  .object({
    model_id: z
      .number()
      .int('model_id must be an integer')
      .positive('model_id must be positive')
      .optional(),
    year: z
      .number()
      .int('year must be an integer')
      .min(1900, 'year must be >= 1900')
      .max(MAX_VEHICLE_YEAR, `year cannot exceed ${MAX_VEHICLE_YEAR}`)
      .optional()
      .nullable(),
    color: z
      .string()
      .trim()
      .max(30, 'color max length is 30')
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
    path: ['fields'],
  });
