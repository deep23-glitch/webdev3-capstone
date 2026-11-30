import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, getPagination } from '../utils/pagination.js';
import { success } from '../utils/response.js';
import { doctorCard } from '../utils/serializers.js';

const SORT_MAP = {
  rating_desc: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
  fee_asc: [{ consultationFee: 'asc' }],
  fee_desc: [{ consultationFee: 'desc' }],
  experience_desc: [{ experienceYears: 'desc' }],
  name_asc: [{ user: { name: 'asc' } }],
};

/**
 * GET /api/doctors   (public)
 * Search + filter + sort + paginate verified doctors.
 */
export const listDoctors = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const { page, limit, skip } = getPagination(q);

  const where = {
    isVerified: true,
    user: { isActive: true },
    ...(q.specialization && {
      specialization: { equals: q.specialization, mode: 'insensitive' },
    }),
    ...((q.minFee !== undefined || q.maxFee !== undefined) && {
      consultationFee: {
        ...(q.minFee !== undefined && { gte: q.minFee }),
        ...(q.maxFee !== undefined && { lte: q.maxFee }),
      },
    }),
    ...(q.minRating !== undefined && { ratingAvg: { gte: q.minRating } }),
    ...(q.q && {
      OR: [
        { user: { name: { contains: q.q, mode: 'insensitive' } } },
        { specialization: { contains: q.q, mode: 'insensitive' } },
        { clinicName: { contains: q.q, mode: 'insensitive' } },
        { bio: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, doctors] = await prisma.$transaction([
    prisma.doctorProfile.count({ where }),
    prisma.doctorProfile.findMany({
      where,
      include: { user: { select: { name: true, avatarUrl: true } } },
      orderBy: SORT_MAP[q.sort] || [{ ratingAvg: 'desc' }, { experienceYears: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Doctors fetched successfully',
    data: doctors.map(doctorCard),
    meta: buildMeta(total, page, limit),
  });
});

/**
 * GET /api/doctors/specializations   (public)
 * Powers the filter dropdown on the "Find a doctor" page.
 */
export const listSpecializations = asyncHandler(async (_req, res) => {
  const rows = await prisma.doctorProfile.findMany({
    where: { isVerified: true, user: { isActive: true } },
    select: { specialization: true },
    distinct: ['specialization'],
    orderBy: { specialization: 'asc' },
  });

  return success(res, {
    message: 'Specializations fetched successfully',
    data: rows.map((row) => row.specialization),
  });
});

/**
 * GET /api/doctors/:id   (public)
 */
export const getDoctorById = asyncHandler(async (req, res) => {
  const doctor = await prisma.doctorProfile.findFirst({
    where: { id: req.params.id, isVerified: true, user: { isActive: true } },
    include: { user: { select: { name: true, avatarUrl: true } } },
  });

  if (!doctor) throw ApiError.notFound('Doctor not found');

  const availableSlotCount = await prisma.slot.count({
    where: { doctorId: doctor.id, status: 'AVAILABLE', startsAt: { gt: new Date() } },
  });

  return success(res, {
    message: 'Doctor fetched successfully',
    data: { ...doctorCard(doctor), availableSlotCount },
  });
});

/**
 * GET /api/doctors/:id/slots   (public)
 * Only future AVAILABLE slots are returned by default.
 */
export const getDoctorSlots = asyncHandler(async (req, res) => {
  const { from, to, onlyAvailable } = req.validatedQuery;

  const doctor = await prisma.doctorProfile.findFirst({
    where: { id: req.params.id, isVerified: true, user: { isActive: true } },
    select: { id: true },
  });
  if (!doctor) throw ApiError.notFound('Doctor not found');

  const slots = await prisma.slot.findMany({
    where: {
      doctorId: doctor.id,
      startsAt: { gte: from ?? new Date(), ...(to && { lte: to }) },
      ...(onlyAvailable && { status: 'AVAILABLE' }),
    },
    orderBy: { startsAt: 'asc' },
    select: { id: true, startsAt: true, endsAt: true, status: true },
  });

  return success(res, { message: 'Slots fetched successfully', data: slots });
});

/**
 * GET /api/doctors/:id/reviews   (public)
 */
export const getDoctorReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.validatedQuery);

  const where = { doctorId: req.params.id };
  const [total, reviews] = await prisma.$transaction([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: { patient: { select: { name: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Reviews fetched successfully',
    data: reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      patientName: review.patient?.name ?? 'Patient',
      patientAvatarUrl: review.patient?.avatarUrl ?? null,
    })),
    meta: buildMeta(total, page, limit),
  });
});

/**
 * GET /api/doctors/me   (DOCTOR)
 */
export const getMyProfile = asyncHandler(async (req, res) => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: req.user.doctorProfileId },
    include: { user: { select: { name: true, avatarUrl: true, email: true } } },
  });
  if (!doctor) throw ApiError.notFound('Doctor profile not found');

  return success(res, {
    message: 'Doctor profile fetched successfully',
    data: { ...doctorCard(doctor), email: doctor.user?.email },
  });
});

/**
 * PUT /api/doctors/me   (DOCTOR)
 */
export const updateMyProfile = asyncHandler(async (req, res) => {
  const doctor = await prisma.doctorProfile.update({
    where: { id: req.user.doctorProfileId },
    data: req.body,
    include: { user: { select: { name: true, avatarUrl: true } } },
  });

  return success(res, { message: 'Doctor profile updated successfully', data: doctorCard(doctor) });
});

/**
 * GET /api/doctors/me/stats   (DOCTOR)
 * Aggregates for the doctor dashboard.
 */
export const getMyStats = asyncHandler(async (req, res) => {
  const doctorId = req.user.doctorProfileId;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);

  const [doctor, statusGroups, totalAppointments, uniquePatients, todaysAppointments, upcomingSlots, completedFees] =
    await prisma.$transaction([
      prisma.doctorProfile.findUnique({ where: { id: doctorId }, select: { ratingAvg: true, ratingCount: true } }),
      prisma.appointment.groupBy({ by: ['status'], where: { doctorId }, _count: { _all: true } }),
      prisma.appointment.count({ where: { doctorId } }),
      prisma.appointment.findMany({ where: { doctorId }, select: { patientId: true }, distinct: ['patientId'] }),
      prisma.appointment.count({
        where: { doctorId, slot: { startsAt: { gte: startOfToday, lt: endOfToday } } },
      }),
      prisma.slot.count({ where: { doctorId, status: 'AVAILABLE', startsAt: { gt: now } } }),
      prisma.appointment.aggregate({ where: { doctorId, status: 'COMPLETED' }, _sum: { fee: true } }),
    ]);

  const byStatus = statusGroups.reduce((acc, row) => ({ ...acc, [row.status]: row._count._all }), {});

  return success(res, {
    message: 'Doctor statistics fetched successfully',
    data: {
      totalAppointments,
      todayAppointments: todaysAppointments,
      uniquePatients: uniquePatients.length,
      upcomingAvailableSlots: upcomingSlots,
      completedAppointments: byStatus.COMPLETED || 0,
      earnings: completedFees._sum.fee || 0,
      ratingAvg: doctor?.ratingAvg ?? 0,
      ratingCount: doctor?.ratingCount ?? 0,
      appointmentsByStatus: {
        PENDING: byStatus.PENDING || 0,
        CONFIRMED: byStatus.CONFIRMED || 0,
        COMPLETED: byStatus.COMPLETED || 0,
        CANCELLED: byStatus.CANCELLED || 0,
        NO_SHOW: byStatus.NO_SHOW || 0,
      },
    },
  });
});
