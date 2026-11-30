import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { created, success } from '../utils/response.js';

const MINUTE = 60 * 1000;

/**
 * POST /api/slots   (DOCTOR)
 * Publish one consultation slot. Either endsAt or durationMin must be supplied.
 */
export const createSlot = asyncHandler(async (req, res) => {
  const { startsAt, endsAt, durationMin } = req.body;
  const doctorId = req.user.doctorProfileId;

  if (startsAt.getTime() <= Date.now()) {
    throw ApiError.badRequest('A slot must start in the future');
  }

  const end = endsAt ?? new Date(startsAt.getTime() + durationMin * MINUTE);
  if (end.getTime() <= startsAt.getTime()) throw ApiError.badRequest('Slot end time must be after its start time');

  const slot = await prisma.slot.create({
    data: { doctorId, startsAt, endsAt: end },
  });

  return created(res, 'Slot created successfully', slot);
});

/**
 * POST /api/slots/bulk   (DOCTOR)
 * Generates a whole week/month of slots from a daily time window in one call.
 * A synthetic test schedule is tedious to enter one slot at a time, so this is
 * the endpoint that makes the dashboard usable in a real clinic.
 */
export const createBulkSlots = asyncHandler(async (req, res) => {
  const { startDate, endDate, dailyStartTime, dailyEndTime, slotDurationMin, skipWeekends } = req.body;
  const doctorId = req.user.doctorProfileId;

  const [startHour, startMinute] = dailyStartTime.split(':').map(Number);
  const [endHour, endMinute] = dailyEndTime.split(':').map(Number);

  const rows = [];
  const cursor = new Date(startDate);
  const last = new Date(endDate);
  let guard = 0;

  while (cursor.getTime() <= last.getTime() && guard < 400) {
    guard += 1;
    const day = cursor.getUTCDay();
    const isWeekend = day === 0 || day === 6;

    if (!(skipWeekends && isWeekend)) {
      // Build clinic-local times from the calendar date
      const dayStart = new Date(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        startHour,
        startMinute,
        0,
        0,
      );
      const dayEnd = new Date(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        endHour,
        endMinute,
        0,
        0,
      );

      for (let t = dayStart.getTime(); t + slotDurationMin * MINUTE <= dayEnd.getTime(); t += slotDurationMin * MINUTE) {
        const startsAt = new Date(t);
        if (startsAt.getTime() > Date.now()) {
          rows.push({
            doctorId,
            startsAt,
            endsAt: new Date(t + slotDurationMin * MINUTE),
          });
        }
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  if (rows.length === 0) throw ApiError.badRequest('No future slots fall inside the selected window');

  // skipDuplicates relies on the @@unique([doctorId, startsAt]) constraint,
  // which makes re-running the generator idempotent instead of duplicating.
  const result = await prisma.slot.createMany({ data: rows, skipDuplicates: true });

  return created(res, `${result.count} slot(s) created successfully`, {
    requested: rows.length,
    created: result.count,
    skipped: rows.length - result.count,
  });
});

/**
 * GET /api/slots/mine   (DOCTOR)
 */
export const listMySlots = asyncHandler(async (req, res) => {
  const { from, to, status } = req.validatedQuery;

  const slots = await prisma.slot.findMany({
    where: {
      doctorId: req.user.doctorProfileId,
      startsAt: { gte: from ?? new Date(), ...(to && { lte: to }) },
      ...(status && { status }),
    },
    orderBy: { startsAt: 'asc' },
    take: 300,
    include: {
      // A slot may have older cancelled appointments; show the latest one.
      appointments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, status: true, patient: { select: { name: true } } },
      },
    },
  });

  return success(res, {
    message: 'Slots fetched successfully',
    data: slots.map((slot) => ({
      id: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      status: slot.status,
      appointment: slot.appointments[0]
        ? {
            id: slot.appointments[0].id,
            status: slot.appointments[0].status,
            patientName: slot.appointments[0].patient?.name,
          }
        : null,
    })),
  });
});

const findOwnSlot = async (slotId, doctorId) => {
  const slot = await prisma.slot.findUnique({ where: { id: slotId } });
  if (!slot) throw ApiError.notFound('Slot not found');
  if (slot.doctorId !== doctorId) throw ApiError.forbidden('This slot belongs to another doctor');
  return slot;
};

/**
 * PATCH /api/slots/:id/block   (DOCTOR)
 */
export const blockSlot = asyncHandler(async (req, res) => {
  const slot = await findOwnSlot(req.params.id, req.user.doctorProfileId);
  if (slot.status !== 'AVAILABLE') throw ApiError.conflict(`Only available slots can be blocked (this one is ${slot.status})`);

  const updated = await prisma.slot.update({ where: { id: slot.id }, data: { status: 'BLOCKED' } });
  return success(res, { message: 'Slot blocked successfully', data: updated });
});

/**
 * PATCH /api/slots/:id/unblock   (DOCTOR)
 */
export const unblockSlot = asyncHandler(async (req, res) => {
  const slot = await findOwnSlot(req.params.id, req.user.doctorProfileId);
  if (slot.status !== 'BLOCKED') throw ApiError.conflict('Only blocked slots can be reopened');

  const updated = await prisma.slot.update({ where: { id: slot.id }, data: { status: 'AVAILABLE' } });
  return success(res, { message: 'Slot reopened successfully', data: updated });
});

/**
 * DELETE /api/slots/:id   (DOCTOR)
 * A booked slot is part of a patient's history, so it can never be deleted.
 */
export const deleteSlot = asyncHandler(async (req, res) => {
  const slot = await findOwnSlot(req.params.id, req.user.doctorProfileId);
  if (slot.status === 'BOOKED') throw ApiError.conflict('A booked slot cannot be deleted. Cancel the appointment instead.');

  await prisma.slot.delete({ where: { id: slot.id } });
  return success(res, { message: 'Slot deleted successfully', data: { id: slot.id } });
});
