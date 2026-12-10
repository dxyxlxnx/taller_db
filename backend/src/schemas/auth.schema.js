import { z } from 'zod';

export const registerSchema = z.object({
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
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email format'),
  password: z.string().min(1, 'password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email format')
    .max(100, 'email max length is 100'),
});
