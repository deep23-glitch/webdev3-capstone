import { Router } from 'express';
import * as appointments from '../controllers/appointment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentIdParamSchema,
  appointmentListQuerySchema,
  createAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize('PATIENT'), validate({ body: createAppointmentSchema }), appointments.createAppointment);

// Fixed paths before "/:id"
router.get('/my', authorize('PATIENT'), validate({ query: appointmentListQuerySchema }), appointments.listMyAppointments);
router.get('/doctor', authorize('DOCTOR'), validate({ query: appointmentListQuerySchema }), appointments.listDoctorAppointments);
router.get('/', authorize('ADMIN'), validate({ query: appointmentListQuerySchema }), appointments.listAllAppointments);

router.get('/:id', validate({ params: appointmentIdParamSchema }), appointments.getAppointmentById);
router.patch(
  '/:id/status',
  validate({ params: appointmentIdParamSchema, body: updateAppointmentStatusSchema }),
  appointments.updateAppointmentStatus,
);

export default router;
