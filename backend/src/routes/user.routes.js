import { Router } from 'express';
import {
  getUsers,
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  createUser,
  updateUserState,
} from '../controllers/user.controller.js';
import { verifyToken, authorizeRoles } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { ROLES } from '../models/user.model.js';
import {
  updateProfileSchema,
  changePasswordSchema,
  adminCreateUserSchema,
  userIdParamSchema,
  updateUserStateSchema,
} from '../schemas/user.schema.js';

const router = Router();

// Authenticated user self-service routes (/me must precede /:id)
router.get('/me', verifyToken, getMyProfile);
router.patch('/me', verifyToken, validate(updateProfileSchema), updateMyProfile);
router.patch('/me/password', verifyToken, validate(changePasswordSchema), changeMyPassword);

// Administrator management routes
router.get('/', verifyToken, authorizeRoles(ROLES.ADMINISTRATOR), getUsers);
router.post(
  '/',
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(adminCreateUserSchema),
  createUser
);
router.patch(
  '/:id/state',
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(userIdParamSchema, 'params'),
  validate(updateUserStateSchema),
  updateUserState
);

export default router;
