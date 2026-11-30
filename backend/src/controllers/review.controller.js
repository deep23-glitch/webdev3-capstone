import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, getPagination } from '../utils/pagination.js';
import { created, success } from '../utils/response.js';

/**
 * POST /api/reviews   (PATIENT)
 * Only a completed consultation can be reviewed, and only once.
 * The doctor's cached rating columns are recalculated in the same transaction
 * so the public listing never shows a stale average.
 */
export const createReview = asyncHandler(async (req, res) => {
  const { appointmentId, rating, comment } = req.body;

  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) throw ApiError.notFound('Appointment not found');
  if (appointment.patientId !== req.user.id) throw ApiError.forbidden('You can only review your own appointments');
  if (appointment.status !== 'COMPLETED') {
    throw ApiError.conflict(`You can review a doctor only after the appointment is COMPLETED (current status: ${appointment.status})`);
  }

  const existing = await prisma.review.findUnique({ where: { appointmentId } });
  if (existing) throw ApiError.conflict('You have already reviewed this appointment');

  const review = await prisma.$transaction(async (tx) => {
    const createdReview = await tx.review.create({
      data: {
        appointmentId,
        patientId: req.user.id,
        doctorId: appointment.doctorId,
        rating,
        comment,
      },
    });

    const aggregate = await tx.review.aggregate({
      where: { doctorId: appointment.doctorId },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await tx.doctorProfile.update({
      where: { id: appointment.doctorId },
      data: {
        ratingAvg: aggregate._avg.rating ?? 0,
        ratingCount: aggregate._count._all,
      },
    });

    return createdReview;
  });

  return created(res, 'Thank you! Your review has been submitted.', review);
});

/**
 * GET /api/reviews/my   (PATIENT)
 */
export const listMyReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.validatedQuery);
  const where = { patientId: req.user.id };

  const [total, rows] = await prisma.$transaction([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: { doctor: { include: { user: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return success(res, {
    message: 'Reviews fetched successfully',
    data: rows.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      doctor: { id: review.doctor.id, name: review.doctor.user?.name },
    })),
    meta: buildMeta(total, page, limit),
  });
});
