import { z } from 'zod';

/**
 * All request contracts live here. Controllers can therefore trust their input.
 */

const email = z.string().trim().toLowerCase().email('A valid e-mail address is required');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');
const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(80);
const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,20}$/, 'Please provide a valid phone number');
const nonEmpty = (label, max = 500) =>
  z.string().trim().min(1, `${label} is required`).max(max);

const paginationQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
};

/* ---------------------------------- auth --------------------------------- */

export const registerSchema = z
  .object({
    name,
    email,
    password,
    phone: phone.optional(),
    role: z.enum(['PATIENT', 'DOCTOR']).default('PATIENT'),
    // Doctor-only fields, required when role === 'DOCTOR'
    specialization: z.string().trim().min(2).max(80).optional(),
    qualification: z.string().trim().min(2).max(120).optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    consultationFee: z.coerce.number().int().min(0).max(100000).optional(),
    clinicName: z.string().trim().max(120).optional(),
    clinicAddress: z.string().trim().max(200).optional(),
    bio: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role !== 'DOCTOR') return;
    const doctorFields = [
      ['specialization', 'Specialization is required for doctor accounts'],
      ['qualification', 'Qualification is required for doctor accounts'],
      ['consultationFee', 'Consultation fee is required for doctor accounts'],
    ];
    for (const [field, message] of doctorFields) {
      if (data[field] === undefined || data[field] === '') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
      }
    }
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: password,
});

export const updateProfileSchema = z
  .object({
    name: name.optional(),
    phone: phone.optional(),
    avatarUrl: z.string().trim().url('avatarUrl must be a valid URL').max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' });

/* --------------------------------- doctors -------------------------------- */

export const doctorListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  specialization: z.string().trim().max(80).optional(),
  minFee: z.coerce.number().int().min(0).optional(),
  maxFee: z.coerce.number().int().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['rating_desc', 'fee_asc', 'fee_desc', 'experience_desc', 'name_asc']).optional(),
  ...paginationQuery,
});

export const doctorProfileSchema = z.object({
  specialization: z.string().trim().min(2).max(80).optional(),
  qualification: z.string().trim().min(2).max(120).optional(),
  bio: z.string().trim().max(1000).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  consultationFee: z.coerce.number().int().min(0).max(100000).optional(),
  clinicName: z.string().trim().max(120).optional(),
  clinicAddress: z.string().trim().max(200).optional(),
});

export const doctorIdParamSchema = z.object({ id: z.string().trim().min(1) });

export const doctorSlotsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  onlyAvailable: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
});

export const reviewListQuerySchema = z.object({ ...paginationQuery });

/* ---------------------------------- slots --------------------------------- */

export const createSlotSchema = z
  .object({
    startsAt: z.coerce.date({ invalid_type_error: 'startsAt must be a valid date' }),
    endsAt: z.coerce.date().optional(),
    durationMin: z.coerce.number().int().min(10).max(240).optional(),
  })
  .refine((data) => data.endsAt || data.durationMin, {
    message: 'Provide either endsAt or durationMin',
  })
  .refine((data) => !data.endsAt || data.endsAt > data.startsAt, {
    message: 'endsAt must be after startsAt',
  });

export const bulkSlotSchema = z
  .object({
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    // "09:00" style local clinic times, combined with each date
    dailyStartTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format'),
    dailyEndTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format'),
    slotDurationMin: z.coerce.number().int().min(10).max(240).default(30),
    skipWeekends: z.coerce.boolean().default(false),
  })
  .refine((data) => data.endDate >= data.startDate, { message: 'endDate must be on or after startDate' })
  .refine((data) => data.dailyEndTime > data.dailyStartTime, {
    message: 'dailyEndTime must be later than dailyStartTime',
  });

export const slotIdParamSchema = z.object({ id: z.string().trim().min(1) });

export const mySlotsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  status: z.enum(['AVAILABLE', 'BOOKED', 'BLOCKED']).optional(),
});

/* ------------------------------ appointments ------------------------------ */

export const createAppointmentSchema = z.object({
  slotId: z.string().trim().min(1, 'slotId is required'),
  reason: z.string().trim().max(500).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  doctorNotes: z.string().trim().max(1000).optional(),
});

export const appointmentListQuerySchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  ...paginationQuery,
});

export const appointmentIdParamSchema = z.object({ id: z.string().trim().min(1) });

/* ------------------------------ prescriptions ----------------------------- */

const medicineSchema = z.object({
  name: z.string().trim().min(1, 'Medicine name is required').max(120),
  dosage: z.string().trim().min(1, 'Dosage is required').max(80),
  frequency: z.string().trim().min(1, 'Frequency is required').max(80),
  durationDays: z.coerce.number().int().min(1).max(365),
});

export const createPrescriptionSchema = z.object({
  appointmentId: z.string().trim().min(1, 'appointmentId is required'),
  diagnosis: nonEmpty('Diagnosis', 500),
  medicines: z.array(medicineSchema).min(1, 'At least one medicine is required').max(20),
  advice: z.string().trim().max(1000).optional(),
  followUpDate: z.coerce.date().optional(),
});

/* --------------------------------- reviews -------------------------------- */

export const createReviewSchema = z.object({
  appointmentId: z.string().trim().min(1, 'appointmentId is required'),
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5),
  comment: z.string().trim().max(500).optional(),
});

/* ---------------------------------- admin --------------------------------- */

const booleanQuery = (label) =>
  z
    .enum(['true', 'false'], { errorMap: () => ({ message: `${label} must be "true" or "false"` }) })
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true'));

export const adminUsersQuerySchema = z.object({
  role: z.enum(['PATIENT', 'DOCTOR', 'ADMIN']).optional(),
  q: z.string().trim().max(80).optional(),
  isActive: booleanQuery('isActive'),
  ...paginationQuery,
});

export const adminDoctorsQuerySchema = z.object({
  verified: booleanQuery('verified'),
  q: z.string().trim().max(80).optional(),
  ...paginationQuery,
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive is required', invalid_type_error: 'isActive must be a boolean' }),
});

export const verifyDoctorSchema = z.object({
  isVerified: z.boolean({ required_error: 'isVerified is required', invalid_type_error: 'isVerified must be a boolean' }),
});

export const prescriptionIdParamSchema = z.object({ id: z.string().trim().min(1) });
