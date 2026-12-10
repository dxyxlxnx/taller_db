import { Router } from 'express';
import { getUsers } from '../controllers/user.controller.js';
import { verifyToken, authorizeRoles } from '../middleware/auth.middleware.js';
import { ROLES } from '../models/user.model.js';

const router = Router();

router.get('/', verifyToken, authorizeRoles(ROLES.ADMINISTRATOR), getUsers);

export default router;
