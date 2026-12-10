import { z } from 'zod';

export const COUNTRIES = ['EEUU', 'ITALY', 'JAPAN', 'GERMANY', 'FRANCE'];
export const VEHICLE_CATEGORIES = ['SEDAN', 'SPORT', 'COMPACT', 'VAN'];

export const createBrandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'name is required')
    .max(50, 'name max length is 50'),
  country_origin: z
    .enum(COUNTRIES, {
      errorMap: () => ({
        message: `country_origin must be one of: ${COUNTRIES.join(', ')}`,
      }),
    })
    .optional(),
});

export const modelQuerySchema = z.object({
  brand_id: z.coerce
    .number()
    .int('brand_id must be an integer')
    .positive('brand_id must be positive')
    .optional(),
});

export const createModelSchema = z.object({
  brand_id: z
    .number()
    .int('brand_id must be an integer')
    .positive('brand_id must be positive'),
  name: z
    .string()
    .trim()
    .min(1, 'name is required')
    .max(50, 'name max length is 50'),
  category: z
    .enum(VEHICLE_CATEGORIES, {
      errorMap: () => ({
        message: `category must be one of: ${VEHICLE_CATEGORIES.join(', ')}`,
      }),
    })
    .optional(),
});

export const catalogServiceQuerySchema = z.object({
  active: z.enum(['true', 'false']).optional(),
});

export const catalogServiceIdParamSchema = z.object({
  id: z.coerce
    .number()
    .int('Invalid catalog service id')
    .positive('Invalid catalog service id'),
});

export const createCatalogServiceSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'description is required')
    .max(255, 'description max length is 255'),
  reference_price: z
    .number({ invalid_type_error: 'reference_price must be a number' })
    .nonnegative('reference_price cannot be negative'),
  state_active: z.boolean().optional(),
});

export const updateCatalogServiceSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(1, 'description cannot be empty')
      .max(255, 'description max length is 255')
      .optional(),
    reference_price: z
      .number({ invalid_type_error: 'reference_price must be a number' })
      .nonnegative('reference_price cannot be negative')
      .optional(),
    state_active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
    path: ['fields'],
  });
