import { Router } from 'express';
import {
  getVehicles,
  getVehicleByPlate,
  createVehicle,
  updateVehicle,
} from '../controllers/vehicle.controller.js';
import { verifyToken, authorizeRoles } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  readRateLimiter,
  writeRateLimiter,
} from '../middleware/rateLimit.middleware.js';
import { ROLES } from '../models/user.model.js';
import {
  vehiclePlateParamSchema,
  createVehicleSchema,
  updateVehicleSchema,
} from '../schemas/vehicle.schema.js';

const router = Router();

const STAFF_ROLES = [ROLES.ADMINISTRATOR, ROLES.MECHANIC];

router.get('/', readRateLimiter, verifyToken, authorizeRoles(...STAFF_ROLES), getVehicles);
router.get(
  '/:plate',
  readRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  validate(vehiclePlateParamSchema, 'params'),
  getVehicleByPlate
);
router.post(
  '/',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  validate(createVehicleSchema),
  createVehicle
);
router.patch(
  '/:plate',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  validate(vehiclePlateParamSchema, 'params'),
  validate(updateVehicleSchema),
  updateVehicle
);

export default router;
