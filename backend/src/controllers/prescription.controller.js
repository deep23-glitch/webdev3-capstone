import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, getPagination } from '../utils/pagination.js';
import { created, success } from '../utils/response.js';

const include = {
  appointment: {
    include: {
      slot: true,
      patient: { select: { id: true, name: true, email: true, phone: true } },
      doctor: {
        select: { id: true, specialization: true, clinicName: true, user: { select: { name: true } } },
      },
    },
  },
};

/**
 * POST /api/prescriptions   (DOCTOR)
 * A doctor can only prescribe against their own consultation,
 * and only once it has been confirmed or completed.
 */
export const createPrescription = asyncHandler(async (req, res) => {
  const { appointmentId, diagnosis, medicines, advice, followUpDate } = req.body;

  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) throw ApiError.notFound('Appointment not found');
  if (appointment.doctorId !== req.user.doctorProfileId) {
    throw ApiError.forbidden('You can only write prescriptions for your own appointments');
  }
  if (!['CONFIRMED', 'COMPLETED'].includes(appointment.status)) {
    throw ApiError.conflict(`A prescription requires a CONFIRMED or COMPLETED appointment (current status: ${appointment.status})`);
  }

  const existing = await prisma.prescription.findUnique({ where: { appointmentId } });
  if (existing) throw ApiError.conflict('A prescription already exists for this appointment');

  const prescription = await prisma.prescription.create({
    data: { appointmentId, diagnosis, medicines, advice, followUpDate },
    include,
  });

  return created(res, 'Prescription created successfully', prescription);
});

const canView = (prescription, actor) =>
  actor.role === 'ADMIN' ||
  (actor.role === 'PATIENT' && prescription.appointment.patientId === actor.id) ||
  (actor.role === 'DOCTOR' && prescription.appointment.doctorId === actor.doctorProfileId);

/**
 * GET /api/prescriptions/:id   (PATIENT owner | DOCTOR owner | ADMIN)
 */
export const getPrescriptionById = asyncHandler(async (req, res) => {
  const prescription = await prisma.prescription.findUnique({
    where: { id: req.params.id },
    include,
  });
  if (!prescription) throw ApiError.notFound('Prescription not found');
  if (!canView(prescription, req.user)) throw ApiError.forbidden('You do not have access to this prescription');

  return success(res, { message: 'Prescription fetched successfully', data: prescription });
});

/**
 * GET /api/prescriptions/my   (PATIENT)
 */
export const listMyPrescriptions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.validatedQuery);
  const where = { appointment: { patientId: req.user.id } };

  const [total, rows] = await prisma.$transaction([
    prisma.prescription.count({ where }),
    prisma.prescription.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Prescriptions fetched successfully',
    data: rows,
    meta: buildMeta(total, page, limit),
  });
});

/**
 * GET /api/prescriptions/doctor   (DOCTOR)
 */
export const listDoctorPrescriptions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.validatedQuery);
  const where = { appointment: { doctorId: req.user.doctorProfileId } };

  const [total, rows] = await prisma.$transaction([
    prisma.prescription.count({ where }),
    prisma.prescription.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Prescriptions fetched successfully',
    data: rows,
    meta: buildMeta(total, page, limit),
  });
});
