import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminDoctorsQuerySchema,
  adminUsersQuerySchema,
  updateUserStatusSchema,
  verifyDoctorSchema,
} from '../validators/schemas.js';

const router = Router();

// Every admin endpoint requires a valid token with role ADMIN.
router.use(authenticate, authorize('ADMIN'));

router.get('/stats', admin.getDashboardStats);
router.get('/users', validate({ query: adminUsersQuerySchema }), admin.listUsers);
router.patch('/users/:id/status', validate({ body: updateUserStatusSchema }), admin.updateUserStatus);
router.get('/doctors', validate({ query: adminDoctorsQuerySchema }), admin.listDoctorsForAdmin);
router.patch('/doctors/:id/verify', validate({ body: verifyDoctorSchema }), admin.verifyDoctor);

export default router;
