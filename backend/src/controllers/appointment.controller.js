import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, getPagination } from '../utils/pagination.js';
import { created, success } from '../utils/response.js';
import { appointmentDetail } from '../utils/serializers.js';

const fullInclude = {
  slot: true,
  patient: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } },
  doctor: {
    select: {
      id: true,
      specialization: true,
      consultationFee: true,
      clinicName: true,
      clinicAddress: true,
      user: { select: { name: true, avatarUrl: true } },
    },
  },
  prescription: true,
  review: true,
};

/**
 * Which status changes each actor may perform.
 * Keeping this as data (not nested ifs) makes the rule set auditable
 * and easy to extend without touching the controller logic.
 */
const ALLOWED_TRANSITIONS = {
  PATIENT: { CANCELLED: ['PENDING', 'CONFIRMED'] },
  DOCTOR: {
    CONFIRMED: ['PENDING'],
    COMPLETED: ['CONFIRMED'],
    CANCELLED: ['PENDING', 'CONFIRMED'],
    NO_SHOW: ['CONFIRMED'],
  },
  ADMIN: {
    CONFIRMED: ['PENDING'],
    COMPLETED: ['CONFIRMED'],
    CANCELLED: ['PENDING', 'CONFIRMED'],
    NO_SHOW: ['CONFIRMED'],
  },
};

/**
 * POST /api/appointments   (PATIENT)
 *
 * The slot is claimed with a conditional UPDATE inside a transaction.
 * Two patients clicking "Book" at the same instant therefore cannot both win:
 * the second updateMany matches zero rows and gets a 409.
 */
export const createAppointment = asyncHandler(async (req, res) => {
  const { slotId, reason } = req.body;

  const appointment = await prisma.$transaction(async (tx) => {
    const slot = await tx.slot.findUnique({
      where: { id: slotId },
      include: { doctor: { select: { id: true, isVerified: true, consultationFee: true, userId: true, user: { select: { isActive: true } } } } },
    });

    if (!slot) throw ApiError.notFound('Slot not found');
    if (!slot.doctor.isVerified || !slot.doctor.user?.isActive) {
      throw ApiError.badRequest('This doctor is not currently accepting appointments');
    }
    if (slot.status !== 'AVAILABLE') throw ApiError.conflict('This slot is no longer available');
    if (slot.startsAt.getTime() <= Date.now()) throw ApiError.badRequest('Cannot book a slot that has already started');
    if (slot.doctor.userId === req.user.id) throw ApiError.badRequest('You cannot book an appointment with yourself');

    const alreadyBooked = await tx.appointment.findFirst({
      where: {
        patientId: req.user.id,
        status: { in: ['PENDING', 'CONFIRMED'] },
        slot: { startsAt: slot.startsAt },
      },
    });
    if (alreadyBooked) throw ApiError.conflict('You already have an appointment at this time');

    const claimed = await tx.slot.updateMany({
      where: { id: slot.id, status: 'AVAILABLE' },
      data: { status: 'BOOKED' },
    });
    if (claimed.count === 0) throw ApiError.conflict('This slot was just booked by another patient. Please pick a different one.');

    return tx.appointment.create({
      data: {
        slotId: slot.id,
        patientId: req.user.id,
        doctorId: slot.doctorId,
        fee: slot.doctor.consultationFee,
        reason,
        status: 'PENDING',
      },
      include: fullInclude,
    });
  });

  return created(res, 'Appointment booked successfully. Waiting for doctor confirmation.', appointmentDetail(appointment));
});

const listAppointments = async ({ where, query }) => {
  const { page, limit, skip } = getPagination(query);

  const filters = {
    ...where,
    ...(query.status && { status: query.status }),
    ...((query.from || query.to) && {
      slot: {
        startsAt: {
          ...(query.from && { gte: query.from }),
          ...(query.to && { lte: query.to }),
        },
      },
    }),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.appointment.count({ where: filters }),
    prisma.appointment.findMany({
      where: filters,
      include: fullInclude,
      orderBy: { slot: { startsAt: 'desc' } },
      skip,
      take: limit,
    }),
  ]);

  return { data: rows.map(appointmentDetail), meta: buildMeta(total, page, limit) };
};

/**
 * GET /api/appointments/my   (PATIENT)
 */
export const listMyAppointments = asyncHandler(async (req, res) => {
  const result = await listAppointments({
    where: { patientId: req.user.id },
    query: req.validatedQuery,
  });
  return success(res, { message: 'Appointments fetched successfully', ...result });
});

/**
 * GET /api/appointments/doctor   (DOCTOR)
 */
export const listDoctorAppointments = asyncHandler(async (req, res) => {
  const result = await listAppointments({
    where: { doctorId: req.user.doctorProfileId },
    query: req.validatedQuery,
  });
  return success(res, { message: 'Appointments fetched successfully', ...result });
});

/**
 * GET /api/appointments   (ADMIN)
 */
export const listAllAppointments = asyncHandler(async (req, res) => {
  const result = await listAppointments({ where: {}, query: req.validatedQuery });
  return success(res, { message: 'Appointments fetched successfully', ...result });
});

const findAppointmentForActor = async (appointmentId, actor) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: fullInclude,
  });
  if (!appointment) throw ApiError.notFound('Appointment not found');

  const isOwner =
    (actor.role === 'PATIENT' && appointment.patientId === actor.id) ||
    (actor.role === 'DOCTOR' && appointment.doctorId === actor.doctorProfileId) ||
    actor.role === 'ADMIN';

  if (!isOwner) throw ApiError.forbidden('You do not have access to this appointment');
  return appointment;
};

/**
 * GET /api/appointments/:id   (PATIENT owner | DOCTOR owner | ADMIN)
 */
export const getAppointmentById = asyncHandler(async (req, res) => {
  const appointment = await findAppointmentForActor(req.params.id, req.user);
  return success(res, { message: 'Appointment fetched successfully', data: appointmentDetail(appointment) });
});

/**
 * PATCH /api/appointments/:id/status
 * Patient may cancel; doctor/admin may confirm, complete, cancel or mark no-show.
 * Cancelling a future appointment releases the slot back to the pool.
 */
export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, doctorNotes } = req.body;
  const actor = req.user;

  const appointment = await findAppointmentForActor(req.params.id, actor);

  const allowedFrom = ALLOWED_TRANSITIONS[actor.role]?.[nextStatus];
  if (!allowedFrom) {
    throw ApiError.forbidden(`${actor.role} cannot set an appointment to ${nextStatus}`);
  }
  if (!allowedFrom.includes(appointment.status)) {
    throw ApiError.conflict(`Cannot change status from ${appointment.status} to ${nextStatus}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: nextStatus,
        ...(doctorNotes !== undefined && { doctorNotes }),
      },
      include: fullInclude,
    });

    // Release the slot only if the consultation never happened.
    if (nextStatus === 'CANCELLED' && appointment.slot.startsAt.getTime() > Date.now()) {
      await tx.slot.update({ where: { id: appointment.slotId }, data: { status: 'AVAILABLE' } });
    }

    return result;
  });

  return success(res, {
    message: `Appointment ${nextStatus.toLowerCase()} successfully`,
    data: appointmentDetail(updated),
  });
});
