import { Router } from 'express';
import { register, login, forgotPassword } from '../controllers/auth.controller.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.use(authRateLimiter);

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);

export default router;
