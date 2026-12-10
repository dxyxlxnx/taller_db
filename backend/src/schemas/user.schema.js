import { z } from 'zod';
import { USER_STATES } from '../models/user.model.js';

const USER_STATE_VALUES = Object.values(USER_STATES);

export const updateProfileSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(1, 'first_name cannot be empty')
      .max(30, 'first_name max length is 30')
      .optional(),
    last_name: z
      .string()
      .trim()
      .min(1, 'last_name cannot be empty')
      .max(30, 'last_name max length is 30')
      .optional(),
    phone_number: z
      .string()
      .trim()
      .max(15, 'phone_number max length is 15')
      .optional()
      .nullable(),
    username: z
      .string()
      .trim()
      .min(3, 'username must be at least 3 characters')
      .max(50, 'username max length is 50')
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Invalid email format')
      .max(100, 'email max length is 100')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
    path: ['fields'],
  });

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'current_password is required'),
    new_password: z.string().min(6, 'new_password must be at least 6 characters'),
  })
  .refine((data) => data.current_password !== data.new_password, {
    message: 'new_password must be different from current_password',
    path: ['new_password'],
  });

export const adminCreateUserSchema = z.object({
  role_id: z
    .number()
    .int('role_id must be an integer')
    .refine((val) => [1, 2, 3].includes(val), {
      message: 'role_id must be 1 (ADMINISTRATOR), 2 (MECHANIC), or 3 (CUSTOMER)',
    }),
  id_card: z.string().trim().min(1, 'id_card is required').max(10, 'id_card max length is 10'),
  username: z
    .string()
    .trim()
    .min(3, 'username must be at least 3 characters')
    .max(50, 'username max length is 50'),
  first_name: z
    .string()
    .trim()
    .min(1, 'first_name is required')
    .max(30, 'first_name max length is 30'),
  last_name: z
    .string()
    .trim()
    .min(1, 'last_name is required')
    .max(30, 'last_name max length is 30'),
  password: z.string().min(6, 'password must be at least 6 characters'),
  phone_number: z
    .string()
    .trim()
    .max(15, 'phone_number max length is 15')
    .optional()
    .nullable(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email format')
    .max(100, 'email max length is 100'),
  state: z.enum(USER_STATE_VALUES).optional(),
});

export const userIdParamSchema = z.object({
  id: z.coerce.number().int('Invalid user id').positive('Invalid user id'),
});

export const updateUserStateSchema = z.object({
  state: z.enum(USER_STATE_VALUES, {
    errorMap: () => ({
      message: `state must be one of: ${USER_STATE_VALUES.join(', ')}`,
    }),
  }),
});
