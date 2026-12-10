import { Router } from 'express';
import {
  getBrands,
  createBrand,
  getModels,
  createModel,
  getCatalogServices,
  createCatalogService,
  updateCatalogService,
} from '../controllers/catalog.controller.js';
import { verifyToken, authorizeRoles } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  readRateLimiter,
  writeRateLimiter,
} from '../middleware/rateLimit.middleware.js';
import { ROLES } from '../models/user.model.js';
import {
  createBrandSchema,
  modelQuerySchema,
  createModelSchema,
  catalogServiceQuerySchema,
  catalogServiceIdParamSchema,
  createCatalogServiceSchema,
  updateCatalogServiceSchema,
} from '../schemas/catalog.schema.js';

const router = Router();

const STAFF_ROLES = [ROLES.ADMINISTRATOR, ROLES.MECHANIC];

// Brands
router.get(
  '/brands',
  readRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  getBrands
);
router.post(
  '/brands',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(createBrandSchema),
  createBrand
);

// Models
router.get(
  '/models',
  readRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  validate(modelQuerySchema, 'query'),
  getModels
);
router.post(
  '/models',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(createModelSchema),
  createModel
);

// Catalog services
router.get(
  '/services',
  readRateLimiter,
  verifyToken,
  authorizeRoles(...STAFF_ROLES),
  validate(catalogServiceQuerySchema, 'query'),
  getCatalogServices
);
router.post(
  '/services',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(createCatalogServiceSchema),
  createCatalogService
);
router.patch(
  '/services/:id',
  writeRateLimiter,
  verifyToken,
  authorizeRoles(ROLES.ADMINISTRATOR),
  validate(catalogServiceIdParamSchema, 'params'),
  validate(updateCatalogServiceSchema),
  updateCatalogService
);

export default router;
