import { Router } from 'express';
import * as prescriptions from '../controllers/prescription.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentListQuerySchema,
  createPrescriptionSchema,
  prescriptionIdParamSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize('DOCTOR'), validate({ body: createPrescriptionSchema }), prescriptions.createPrescription);
router.get('/my', authorize('PATIENT'), validate({ query: appointmentListQuerySchema }), prescriptions.listMyPrescriptions);
router.get('/doctor', authorize('DOCTOR'), validate({ query: appointmentListQuerySchema }), prescriptions.listDoctorPrescriptions);
router.get('/:id', validate({ params: prescriptionIdParamSchema }), prescriptions.getPrescriptionById);

export default router;
