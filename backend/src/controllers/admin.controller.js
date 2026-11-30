import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, getPagination } from '../utils/pagination.js';
import { success } from '../utils/response.js';
import { doctorCard, publicUser } from '../utils/serializers.js';

/**
 * GET /api/admin/stats   (ADMIN)
 * Everything the admin dashboard needs in a single round trip.
 */
export const getDashboardStats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeUsers,
    patients,
    doctorProfiles,
    pendingVerification,
    totalAppointments,
    statusGroups,
    revenue,
    specializations,
    recentAppointments,
    lastWeekAppointments,
    topDoctors,
  ] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { role: 'PATIENT' } }),
    prisma.doctorProfile.count(),
    prisma.doctorProfile.count({ where: { isVerified: false } }),
    prisma.appointment.count(),
    prisma.appointment.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.appointment.aggregate({ where: { status: 'COMPLETED' }, _sum: { fee: true } }),
    prisma.doctorProfile.groupBy({ by: ['specialization'], _count: { _all: true } }),
    prisma.appointment.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        patient: { select: { name: true } },
        doctor: { include: { user: { select: { name: true } } } },
        slot: true,
      },
    }),
    prisma.appointment.findMany({
      where: { slot: { startsAt: { gte: sevenDaysAgo } } },
      select: { slot: { select: { startsAt: true } } },
    }),
    prisma.doctorProfile.findMany({
      where: { isVerified: true },
      take: 5,
      orderBy: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
      include: { user: { select: { name: true, avatarUrl: true } } },
    }),
  ]);

  const byStatus = statusGroups.reduce((acc, row) => ({ ...acc, [row.status]: row._count._all }), {});

  // Build a fixed 7-day series so the chart never has gaps
  const series = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(sevenDaysAgo.getTime() + index * 24 * 60 * 60 * 1000);
    const key = day.toISOString().slice(0, 10);
    const count = lastWeekAppointments.filter(
      (appointment) => appointment.slot.startsAt.toISOString().slice(0, 10) === key,
    ).length;
    return { date: key, appointments: count };
  });

  return success(res, {
    message: 'Dashboard statistics fetched successfully',
    data: {
      users: {
        total: totalUsers,
        active: activeUsers,
        patients,
        doctors: doctorProfiles,
        pendingVerification,
      },
      appointments: {
        total: totalAppointments,
        byStatus: {
          PENDING: byStatus.PENDING || 0,
          CONFIRMED: byStatus.CONFIRMED || 0,
          COMPLETED: byStatus.COMPLETED || 0,
          CANCELLED: byStatus.CANCELLED || 0,
          NO_SHOW: byStatus.NO_SHOW || 0,
        },
        last7Days: series,
      },
      revenue: revenue._sum.fee || 0,
      specializations: specializations.map((row) => ({
        name: row.specialization,
        doctors: row._count._all,
      })),
      topDoctors: topDoctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.user?.name,
        specialization: doctor.specialization,
        ratingAvg: doctor.ratingAvg,
        ratingCount: doctor.ratingCount,
      })),
      recentAppointments: recentAppointments.map((appointment) => ({
        id: appointment.id,
        status: appointment.status,
        startsAt: appointment.slot.startsAt,
        patientName: appointment.patient?.name,
        doctorName: appointment.doctor?.user?.name,
      })),
    },
  });
});

/**
 * GET /api/admin/users?role=&q=&page=&limit=   (ADMIN)
 */
export const listUsers = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const { page, limit, skip } = getPagination(q);

  const where = {
    ...(q.role && { role: q.role }),
    ...(q.isActive !== undefined && { isActive: q.isActive }),
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { email: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: { doctorProfile: { select: { id: true, isVerified: true, specialization: true } } },
    }),
  ]);

  return success(res, {
    message: 'Users fetched successfully',
    data: users.map(publicUser),
    meta: buildMeta(total, page, limit),
  });
});

/**
 * PATCH /api/admin/users/:id/status   (ADMIN)
 * Deactivation is a soft delete: appointments and medical history stay intact.
 */
export const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;

  if (req.params.id === req.user.id) throw ApiError.badRequest('You cannot change the status of your own account');

  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) throw ApiError.notFound('User not found');

  const updated = await prisma.user.update({ where: { id: user.id }, data: { isActive } });

  return success(res, {
    message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
    data: publicUser(updated),
  });
});

/**
 * GET /api/admin/doctors?verified=false   (ADMIN)
 */
export const listDoctorsForAdmin = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const { page, limit, skip } = getPagination(q);

  const where = {
    ...(q.verified !== undefined && { isVerified: q.verified }),
    ...(q.q && {
      OR: [
        { user: { name: { contains: q.q, mode: 'insensitive' } } },
        { specialization: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, doctors] = await prisma.$transaction([
    prisma.doctorProfile.count({ where }),
    prisma.doctorProfile.findMany({
      where,
      include: { user: { select: { name: true, avatarUrl: true, email: true, isActive: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Doctors fetched successfully',
    data: doctors.map((doctor) => ({
      ...doctorCard(doctor),
      email: doctor.user?.email,
      isUserActive: doctor.user?.isActive,
      createdAt: doctor.createdAt,
    })),
    meta: buildMeta(total, page, limit),
  });
});

/**
 * PATCH /api/admin/doctors/:id/verify   (ADMIN)
 * Approving a doctor is what makes them visible in the public directory.
 */
export const verifyDoctor = asyncHandler(async (req, res) => {
  const { isVerified } = req.body;

  const doctor = await prisma.doctorProfile.findUnique({ where: { id: req.params.id } });
  if (!doctor) throw ApiError.notFound('Doctor profile not found');

  const updated = await prisma.doctorProfile.update({
    where: { id: doctor.id },
    data: { isVerified },
    include: { user: { select: { name: true, avatarUrl: true, email: true } } },
  });

  return success(res, {
    message: isVerified ? 'Doctor verified successfully' : 'Doctor verification revoked',
    data: { ...doctorCard(updated), email: updated.user?.email },
  });
});
