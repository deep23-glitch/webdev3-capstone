import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verifies the Bearer token and loads the current user.
 * The user is re-read from the database on every request so that an
 * account deactivated by an admin loses access immediately, rather than
 * when the token happens to expire.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Missing or malformed Authorization header. Expected: Bearer <token>');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { doctorProfile: { select: { id: true, isVerified: true } } },
  });

  if (!user) throw ApiError.unauthorized('User no longer exists');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated. Contact the administrator.');

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    doctorProfileId: user.doctorProfile?.id ?? null,
    doctorVerified: user.doctorProfile?.isVerified ?? false,
  };

  next();
});

/**
 * Role based access control. Use after authenticate().
 * authorize('ADMIN') or authorize('DOCTOR', 'ADMIN')
 */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden(`This endpoint is restricted to: ${roles.join(', ')}`));
  }
  return next();
};

/** Convenience guard for endpoints that need an approved doctor profile. */
export const requireVerifiedDoctor = (req, _res, next) => {
  if (!req.user.doctorProfileId) return next(ApiError.forbidden('No doctor profile is linked to this account'));
  if (!req.user.doctorVerified) {
    return next(ApiError.forbidden('Your doctor profile is pending administrator verification'));
  }
  return next();
};
