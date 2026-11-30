/**
 * Shape Prisma records into API-safe JSON.
 * Keeping this in one place prevents leaking passwordHash or a user's e-mail
 * through a public doctor listing.
 */

export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone,
  avatarUrl: u.avatarUrl,
  isActive: u.isActive,
  createdAt: u.createdAt,
});

export const doctorCard = (d) => ({
  id: d.id,
  userId: d.userId,
  name: d.user?.name,
  specialization: d.specialization,
  qualification: d.qualification,
  experienceYears: d.experienceYears,
  consultationFee: d.consultationFee,
  clinicName: d.clinicName,
  clinicAddress: d.clinicAddress,
  avatarUrl: d.user?.avatarUrl ?? null,
  isVerified: d.isVerified,
  ratingAvg: Number(d.ratingAvg.toFixed ? d.ratingAvg.toFixed(2) : d.ratingAvg),
  ratingCount: d.ratingCount,
  bio: d.bio,
});

export const appointmentDetail = (a) => ({
  id: a.id,
  status: a.status,
  reason: a.reason,
  doctorNotes: a.doctorNotes,
  fee: a.fee,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
  slot: a.slot
    ? { id: a.slot.id, startsAt: a.slot.startsAt, endsAt: a.slot.endsAt }
    : undefined,
  doctor: a.doctor
    ? {
        id: a.doctor.id,
        name: a.doctor.user?.name,
        specialization: a.doctor.specialization,
        consultationFee: a.doctor.consultationFee,
        clinicName: a.doctor.clinicName,
        clinicAddress: a.doctor.clinicAddress,
        avatarUrl: a.doctor.user?.avatarUrl ?? null,
      }
    : undefined,
  patient: a.patient
    ? {
        id: a.patient.id,
        name: a.patient.name,
        email: a.patient.email,
        phone: a.patient.phone,
        avatarUrl: a.patient.avatarUrl,
      }
    : undefined,
  prescription: a.prescription ?? undefined,
  review: a.review ?? undefined,
});
