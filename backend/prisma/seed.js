/**
 * MediSlot database seeder.
 *
 * Creates realistic demo data so the project can be demonstrated immediately:
 *   - 1 admin, 2 patients, 6 verified doctors, 1 doctor awaiting verification
 *   - ~140 consultation slots across past and upcoming days
 *   - appointments in every status, prescriptions and reviews
 *
 * Run with: npm run db:seed   (idempotent - it clears existing data first)
 */
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';

const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const SPECIALIZATIONS = [
  {
    name: 'Dr. Ananya Rao',
    email: 'ananya.rao@medislot.test',
    specialization: 'Cardiology',
    qualification: 'MBBS, MD (Cardiology)',
    experienceYears: 14,
    consultationFee: 900,
    clinicName: 'HeartCare Clinic',
    clinicAddress: 'Sector 18, Noida, Uttar Pradesh',
    bio: 'Interventional cardiologist with 14 years of experience in preventive cardiology, hypertension management and post-angioplasty care.',
    rating: 5,
  },
  {
    name: 'Dr. Vikram Sethi',
    email: 'vikram.sethi@medislot.test',
    specialization: 'Dermatology',
    qualification: 'MBBS, MD (Dermatology)',
    experienceYears: 9,
    consultationFee: 650,
    clinicName: 'SkinWell Clinic',
    clinicAddress: 'Indirapuram, Ghaziabad, Uttar Pradesh',
    bio: 'Treats acne, pigmentation, hair loss and chronic skin conditions with a focus on evidence-based, low-intervention care.',
    rating: 4,
  },
  {
    name: 'Dr. Meera Iyer',
    email: 'meera.iyer@medislot.test',
    specialization: 'Pediatrics',
    qualification: 'MBBS, DCH, DNB (Pediatrics)',
    experienceYears: 11,
    consultationFee: 700,
    clinicName: 'Little Steps Childcare',
    clinicAddress: 'Sector 62, Noida, Uttar Pradesh',
    bio: 'Paediatrician handling newborn care, vaccination schedules, growth tracking and childhood allergies.',
    rating: 5,
  },
  {
    name: 'Dr. Arjun Malhotra',
    email: 'arjun.malhotra@medislot.test',
    specialization: 'Orthopedics',
    qualification: 'MBBS, MS (Orthopaedics)',
    experienceYears: 17,
    consultationFee: 1100,
    clinicName: 'Bone & Joint Centre',
    clinicAddress: 'Vaishali, Ghaziabad, Uttar Pradesh',
    bio: 'Joint replacement and sports injury specialist. Offers non-surgical management plans before recommending surgery.',
    rating: 4,
  },
  {
    name: 'Dr. Sneha Kapoor',
    email: 'sneha.kapoor@medislot.test',
    specialization: 'General Medicine',
    qualification: 'MBBS, MD (Internal Medicine)',
    experienceYears: 7,
    consultationFee: 500,
    clinicName: 'Wellness Point',
    clinicAddress: 'Greater Noida West, Uttar Pradesh',
    bio: 'General physician for fever, infections, diabetes and thyroid follow-ups. First point of contact for most family health issues.',
    rating: 4,
  },
  {
    name: 'Dr. Rahul Menon',
    email: 'rahul.menon@medislot.test',
    specialization: 'Neurology',
    qualification: 'MBBS, DM (Neurology)',
    experienceYears: 13,
    consultationFee: 1200,
    clinicName: 'NeuroCare Institute',
    clinicAddress: 'Connaught Place, New Delhi',
    bio: 'Specialises in migraine, epilepsy and stroke rehabilitation, with a structured headache clinic every week.',
    rating: 5,
  },
];

const PATIENTS = [
  { name: 'Rahul Sharma', email: 'rahul.patient@medislot.test', phone: '+91 9810012345' },
  { name: 'Priya Nair', email: 'priya.patient@medislot.test', phone: '+91 9820034567' },
  { name: 'Amit Verma', email: 'amit.patient@medislot.test', phone: '+91 9830045678' },
];

const REVIEW_COMMENTS = [
  'Explained everything clearly and did not rush the consultation. Highly recommended.',
  'Very patient with my questions. The prescription was easy to follow.',
  'Good experience overall. Waiting time was a little long but the doctor was thorough.',
  'Finally found a doctor who listens. Follow-up advice was practical.',
  'Professional and reassuring. The clinic staff were also helpful.',
];

const REASONS = [
  'Recurring headaches for the past two weeks',
  'Routine follow-up for blood pressure',
  'Skin rash and itching',
  'Knee pain while climbing stairs',
  'Persistent cough and mild fever',
  'Annual health check-up',
];

/** Deterministic pseudo-random generator so demo data is stable across runs. */
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const atTime = (dayOffset, hours, minutes) => {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

async function main() {
  console.log('Seeding MediSlot demo data...\n');

  // ---- Clean slate (child tables first because of foreign keys) ----
  await prisma.review.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.doctorProfile.deleteMany();
  await prisma.user.deleteMany();

  const hash = (password) => bcrypt.hash(password, env.saltRounds);
  const [adminHash, patientHash, doctorHash] = await Promise.all([
    hash('Admin@123'),
    hash('Patient@123'),
    hash('Doctor@123'),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: 'System Administrator',
      email: 'admin@medislot.test',
      passwordHash: adminHash,
      role: 'ADMIN',
      phone: '+91 9900000001',
    },
  });

  const patients = await Promise.all(
    PATIENTS.map((patient) =>
      prisma.user.create({
        data: { ...patient, passwordHash: patientHash, role: 'PATIENT' },
      }),
    ),
  );

  const doctors = [];
  for (const [index, entry] of SPECIALIZATIONS.entries()) {
    const user = await prisma.user.create({
      data: {
        name: entry.name,
        email: entry.email,
        passwordHash: doctorHash,
        role: 'DOCTOR',
        phone: `+91 99000001${String(index).padStart(2, '0')}`,
        doctorProfile: {
          create: {
            specialization: entry.specialization,
            qualification: entry.qualification,
            experienceYears: entry.experienceYears,
            consultationFee: entry.consultationFee,
            clinicName: entry.clinicName,
            clinicAddress: entry.clinicAddress,
            bio: entry.bio,
            isVerified: true,
          },
        },
      },
      include: { doctorProfile: true },
    });
    doctors.push(user);
  }

  // A doctor left unverified on purpose, to demonstrate the admin approval flow.
  await prisma.user.create({
    data: {
      name: 'Dr. Kabir Anand',
      email: 'kabir.anand@medislot.test',
      passwordHash: doctorHash,
      role: 'DOCTOR',
      phone: '+91 9900000199',
      doctorProfile: {
        create: {
          specialization: 'Psychiatry',
          qualification: 'MBBS, MD (Psychiatry)',
          experienceYears: 5,
          consultationFee: 800,
          clinicName: 'MindSpace Clinic',
          clinicAddress: 'Sector 15, Noida, Uttar Pradesh',
          bio: 'Adult psychiatry, anxiety disorders and sleep hygiene. Profile pending administrator verification.',
          isVerified: false,
        },
      },
    },
  });

  // ---- Slots: 3 past days (history) + 4 upcoming days (bookable) ----
  const slotTimes = [
    [10, 0],
    [10, 30],
    [11, 0],
    [11, 30],
  ];
  const dayOffsets = [-3, -2, -1, 1, 2, 3, 4];

  await prisma.slot.createMany({
    data: doctors.flatMap((doctor) =>
      dayOffsets.flatMap((offset) =>
        slotTimes.map(([hour, minute]) => {
          const startsAt = atTime(offset, hour, minute);
          return {
            doctorId: doctor.doctorProfile.id,
            startsAt,
            endsAt: new Date(startsAt.getTime() + 30 * MINUTE),
            status: 'AVAILABLE',
          };
        }),
      ),
    ),
  });

  // ---- Appointments ----
  const random = mulberry32(20251128);
  const pick = (list) => list[Math.floor(random() * list.length)];
  // Future appointments cycle through the states a doctor actually works with,
  // so the dashboard always has something to confirm and something to cancel.
  const futureStatuses = ['PENDING', 'CONFIRMED', 'PENDING', 'CANCELLED'];

  let prescriptionCount = 0;
  let reviewCount = 0;
  let appointmentCount = 0;

  for (const doctor of doctors) {
    const profileId = doctor.doctorProfile.id;
    const slots = await prisma.slot.findMany({
      where: { doctorId: profileId, status: 'AVAILABLE' },
      orderBy: { startsAt: 'asc' },
    });

    // Book roughly half of this doctor's slots, walking them in time order
    const toBook = slots.filter((_, index) => index % 2 === 0).slice(0, 8);

    for (const [index, slot] of toBook.entries()) {
      const isPast = slot.startsAt.getTime() < Date.now();
      const status = isPast ? 'COMPLETED' : futureStatuses[index % futureStatuses.length];
      const patient = patients[index % patients.length];

      const appointment = await prisma.appointment.create({
        data: {
          slotId: slot.id,
          patientId: patient.id,
          doctorId: profileId,
          status,
          fee: doctor.doctorProfile.consultationFee,
          reason: pick(REASONS),
          ...(status === 'COMPLETED' && { doctorNotes: 'Vitals stable. Advised follow-up if symptoms persist.' }),
        },
      });

      await prisma.slot.update({
        where: { id: slot.id },
        data: { status: status === 'CANCELLED' ? 'AVAILABLE' : 'BOOKED' },
      });
      appointmentCount += 1;

      // Completed consultations get a prescription most of the time
      if (status === 'COMPLETED' && random() < 0.85) {
        await prisma.prescription.create({
          data: {
            appointmentId: appointment.id,
            diagnosis: pick([
              'Tension-type headache',
              'Essential hypertension - controlled',
              'Allergic dermatitis',
              'Early osteoarthritis of the knee',
              'Upper respiratory tract infection',
              'Vitamin D deficiency',
            ]),
            medicines: [
              {
                name: pick(['Paracetamol', 'Cetirizine', 'Amlodipine', 'Pantoprazole']),
                dosage: '500 mg',
                frequency: 'Twice a day after meals',
                durationDays: 5,
              },
              {
                name: pick(['Vitamin D3', 'Calcium Carbonate', 'Multivitamin']),
                dosage: '1 tablet',
                frequency: 'Once a day',
                durationDays: 30,
              },
            ],
            advice: 'Drink plenty of water, avoid skipping meals, and return if symptoms worsen.',
            followUpDate: new Date(Date.now() + 14 * DAY),
          },
        });
        prescriptionCount += 1;
      }

      // ...and a review, which feeds the public rating on the doctor card
      if (status === 'COMPLETED' && random() < 0.8) {
        await prisma.review.create({
          data: {
            appointmentId: appointment.id,
            patientId: patient.id,
            doctorId: profileId,
            rating: random() < 0.65 ? 5 : 4,
            comment: pick(REVIEW_COMMENTS),
          },
        });
        reviewCount += 1;
      }
    }
  }

  // Recalculate cached rating columns from the reviews just created
  for (const doctor of doctors) {
    const aggregate = await prisma.review.aggregate({
      where: { doctorId: doctor.doctorProfile.id },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await prisma.doctorProfile.update({
      where: { id: doctor.doctorProfile.id },
      data: {
        ratingAvg: aggregate._avg.rating ?? 0,
        ratingCount: aggregate._count._all,
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    doctors: await prisma.doctorProfile.count(),
    slots: await prisma.slot.count(),
    appointments: appointmentCount,
    prescriptions: prescriptionCount,
    reviews: reviewCount,
  };

  console.log('Seed complete.');
  console.log(`  users: ${counts.users}  |  doctor profiles: ${counts.doctors}  |  slots: ${counts.slots}`);
  console.log(`  appointments: ${counts.appointments}  |  prescriptions: ${counts.prescriptions}  |  reviews: ${counts.reviews}\n`);
  console.log('Demo accounts');
  console.log('  Admin    admin@medislot.test          / Admin@123');
  console.log('  Patient  rahul.patient@medislot.test  / Patient@123');
  console.log('  Patient  priya.patient@medislot.test  / Patient@123');
  console.log('  Doctor   ananya.rao@medislot.test     / Doctor@123');
  console.log('  Doctor   sneha.kapoor@medislot.test   / Doctor@123');
  console.log('\n  (Every seeded doctor uses the password Doctor@123.)');
  console.log(`  Admin account id: ${admin.id}\n`);
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
