import { Router } from 'express';
import * as doctors from '../controllers/doctor.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  doctorIdParamSchema,
  doctorListQuerySchema,
  doctorProfileSchema,
  reviewListQuerySchema,
  doctorSlotsQuerySchema,
} from '../validators/schemas.js';

const router = Router();

/* ---------------------------- doctor self-service --------------------------- */
// Declared before "/:id" so "me" is not swallowed by the dynamic segment.
router.get('/me', authenticate, authorize('DOCTOR'), doctors.getMyProfile);
router.put('/me', authenticate, authorize('DOCTOR'), validate({ body: doctorProfileSchema }), doctors.updateMyProfile);
router.get('/me/stats', authenticate, authorize('DOCTOR'), doctors.getMyStats);

/* -------------------------------- public ---------------------------------- */
router.get('/', validate({ query: doctorListQuerySchema }), doctors.listDoctors);
router.get('/specializations', doctors.listSpecializations);
router.get('/:id', validate({ params: doctorIdParamSchema }), doctors.getDoctorById);
router.get(
  '/:id/slots',
  validate({ params: doctorIdParamSchema, query: doctorSlotsQuerySchema }),
  doctors.getDoctorSlots,
);
router.get(
  '/:id/reviews',
  validate({ params: doctorIdParamSchema, query: reviewListQuerySchema }),
  doctors.getDoctorReviews,
);

export default router;
