import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import * as auth from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadAvatar } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/schemas.js';

const router = Router();

// Brute-force protection on credential endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
  // Tests and local development would otherwise share one counter per IP.
  skip: () => env.nodeEnv === 'test',
});

router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login);

router.get('/me', authenticate, auth.me);
router.put('/profile', authenticate, validate({ body: updateProfileSchema }), auth.updateProfile);
router.put('/change-password', authenticate, validate({ body: changePasswordSchema }), auth.changePassword);
router.post('/avatar', authenticate, uploadAvatar, auth.uploadAvatar);

export default router;
