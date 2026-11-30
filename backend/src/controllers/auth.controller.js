import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../utils/jwt.js';
import { created, success } from '../utils/response.js';
import { publicUser } from '../utils/serializers.js';

const profileOf = (user) => ({
  ...publicUser(user),
  doctorProfile: user.doctorProfile
    ? {
        id: user.doctorProfile.id,
        specialization: user.doctorProfile.specialization,
        qualification: user.doctorProfile.qualification,
        experienceYears: user.doctorProfile.experienceYears,
        consultationFee: user.doctorProfile.consultationFee,
        clinicName: user.doctorProfile.clinicName,
        clinicAddress: user.doctorProfile.clinicAddress,
        bio: user.doctorProfile.bio,
        isVerified: user.doctorProfile.isVerified,
        ratingAvg: user.doctorProfile.ratingAvg,
        ratingCount: user.doctorProfile.ratingCount,
      }
    : null,
});

/**
 * POST /api/auth/register
 * Creates a patient, or a doctor together with a (still unverified) doctor profile.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role, ...doctorFields } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw ApiError.conflict('An account with this e-mail already exists');

  const passwordHash = await bcrypt.hash(password, env.saltRounds);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash,
      role,
      ...(role === 'DOCTOR' && {
        doctorProfile: {
          create: {
            specialization: doctorFields.specialization,
            qualification: doctorFields.qualification,
            experienceYears: doctorFields.experienceYears ?? 0,
            consultationFee: doctorFields.consultationFee,
            clinicName: doctorFields.clinicName,
            clinicAddress: doctorFields.clinicAddress,
            bio: doctorFields.bio,
          },
        },
      }),
    },
    include: { doctorProfile: true },
  });

  const token = signToken({ sub: user.id, role: user.role });

  return created(
    res,
    role === 'DOCTOR'
      ? 'Doctor account created. An administrator must verify your profile before patients can book you.'
      : 'Account created successfully',
    { token, user: profileOf(user) },
  );
});

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { doctorProfile: true },
  });

  // Same message for "no such user" and "wrong password" so the API cannot be
  // used to discover which e-mail addresses are registered.
  const invalid = ApiError.unauthorized('Invalid e-mail or password');
  if (!user) throw invalid;

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw invalid;

  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated. Contact the administrator.');

  const token = signToken({ sub: user.id, role: user.role });
  return success(res, { message: 'Logged in successfully', data: { token, user: profileOf(user) } });
});

/**
 * GET /api/auth/me
 */
export const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { doctorProfile: true },
  });
  if (!user) throw ApiError.unauthorized('User no longer exists');
  return success(res, { message: 'Profile fetched', data: profileOf(user) });
});

/**
 * PUT /api/auth/profile
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: req.body,
    include: { doctorProfile: true },
  });
  return success(res, { message: 'Profile updated successfully', data: profileOf(user) });
});

/**
 * PUT /api/auth/change-password
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) throw ApiError.badRequest('Current password is incorrect');

  const passwordHash = await bcrypt.hash(newPassword, env.saltRounds);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

  return success(res, { message: 'Password changed successfully' });
});

/**
 * POST /api/auth/avatar   (multipart/form-data, field name: avatar)
 */
export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('No image uploaded. Use the "avatar" form field.');

  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { avatarUrl },
    include: { doctorProfile: true },
  });

  return success(res, {
    message: 'Avatar uploaded successfully',
    data: { avatarUrl, user: profileOf(user) },
  });
});
