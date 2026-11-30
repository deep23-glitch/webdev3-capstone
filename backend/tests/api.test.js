/**
 * End-to-end smoke test for the MediSlot API.
 * Exercises every actor and every endpoint against a running server with seeded data.
 *
 * Usage:  npm test          (server must be running: npm run dev)
 *         API=http://localhost:4000 npm test
 */
const API = process.env.API || 'http://localhost:4000';

let passed = 0;
let failed = 0;
const failures = [];

const request = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
};

const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(`${name} ${detail}`);
    console.log(`  FAIL  ${name} ${detail}`);
  }
};

const login = async (email, password) => {
  const res = await request('POST', '/api/auth/login', { body: { email, password } });
  return res.body?.data?.token;
};

const main = async () => {
  console.log(`\nMediSlot API smoke test -> ${API}\n`);

  /* ------------------------------- health -------------------------------- */
  console.log('Health');
  const health = await request('GET', '/api/health');
  check('GET /api/health returns 200', health.status === 200, `got ${health.status}`);

  /* -------------------------------- auth --------------------------------- */
  console.log('\nAuth');
  const adminToken = await login('admin@medislot.test', 'Admin@123');
  const patientToken = await login('rahul.patient@medislot.test', 'Patient@123');
  const doctorToken = await login('ananya.rao@medislot.test', 'Doctor@123');
  check('admin login', Boolean(adminToken));
  check('patient login', Boolean(patientToken));
  check('doctor login', Boolean(doctorToken));

  const badLogin = await request('POST', '/api/auth/login', {
    body: { email: 'rahul.patient@medislot.test', password: 'wrong-password' },
  });
  check('wrong password rejected with 401', badLogin.status === 401, `got ${badLogin.status}`);

  const invalidRegister = await request('POST', '/api/auth/register', {
    body: { name: 'X', email: 'not-an-email', password: '123' },
  });
  check('invalid registration returns 422', invalidRegister.status === 422, `got ${invalidRegister.status}`);
  check('validation errors are field-level', Array.isArray(invalidRegister.body?.errors) && invalidRegister.body.errors.length > 0);

  const unique = Date.now();
  const newPatientEmail = `test.patient.${unique}@example.com`;
  const registered = await request('POST', '/api/auth/register', {
    body: { name: 'Test Patient', email: newPatientEmail, password: 'Test@12345', phone: '+91 9876543210' },
  });
  check('patient registration returns 201', registered.status === 201, `got ${registered.status}`);
  const newPatientToken = registered.body?.data?.token;

  const doctorReg = await request('POST', '/api/auth/register', {
    body: {
      name: 'Dr. Test Unverified',
      email: `test.doctor.${unique}@example.com`,
      password: 'Test@12345',
      role: 'DOCTOR',
      specialization: 'Dentistry',
      qualification: 'BDS',
      consultationFee: 400,
    },
  });
  check('doctor registration returns 201', doctorReg.status === 201, `got ${doctorReg.status}`);
  check('new doctor profile starts unverified', doctorReg.body?.data?.user?.doctorProfile?.isVerified === false);

  const me = await request('GET', '/api/auth/me', { token: patientToken });
  check('GET /api/auth/me returns the patient', me.body?.data?.email === 'rahul.patient@medislot.test');

  const noToken = await request('GET', '/api/auth/me');
  check('missing token returns 401', noToken.status === 401, `got ${noToken.status}`);

  const updatedProfile = await request('PUT', '/api/auth/profile', {
    token: newPatientToken,
    body: { phone: '+91 9000000000' },
  });
  check('PUT /api/auth/profile updates the phone', updatedProfile.body?.data?.phone === '+91 9000000000');

  const passwordChange = await request('PUT', '/api/auth/change-password', {
    token: newPatientToken,
    body: { currentPassword: 'Test@12345', newPassword: 'Test@54321' },
  });
  check('PUT /api/auth/change-password succeeds', passwordChange.status === 200, `got ${passwordChange.status}`);
  const relogin = await login(newPatientEmail, 'Test@54321');
  check('login works with the new password', Boolean(relogin));

  /* ------------------------------- doctors ------------------------------- */
  console.log('\nDoctors (public)');
  const doctors = await request('GET', '/api/doctors?limit=5');
  check('GET /api/doctors returns verified doctors', doctors.body?.data?.length > 0);
  check('unverified doctors are hidden', doctors.body.data.every((d) => d.isVerified === true));
  check('pagination meta present', typeof doctors.body?.meta?.total === 'number');
  check('doctor e-mail is not exposed publicly', doctors.body.data.every((d) => d.email === undefined));

  const filtered = await request('GET', '/api/doctors?specialization=Cardiology');
  check('specialization filter works', filtered.body?.data?.length >= 1 && filtered.body.data.every((d) => d.specialization === 'Cardiology'));

  const sorted = await request('GET', '/api/doctors?sort=fee_asc&limit=10');
  const fees = sorted.body.data.map((d) => d.consultationFee);
  check('fee_asc sorting is ordered', fees.every((fee, i) => i === 0 || fees[i - 1] <= fee), JSON.stringify(fees));

  const searched = await request('GET', '/api/doctors?q=Meera');
  check('name search works', searched.body?.data?.some((d) => d.name.includes('Meera')));

  const specializations = await request('GET', '/api/doctors/specializations');
  check('GET /api/doctors/specializations returns a list', Array.isArray(specializations.body?.data) && specializations.body.data.length > 0);

  const doctorId = doctors.body.data[0].id;
  const doctorDetail = await request('GET', `/api/doctors/${doctorId}`);
  check('GET /api/doctors/:id works', doctorDetail.status === 200, `got ${doctorDetail.status}`);
  check('doctor detail includes availableSlotCount', typeof doctorDetail.body?.data?.availableSlotCount === 'number');

  const missingDoctor = await request('GET', '/api/doctors/does-not-exist');
  check('unknown doctor returns 404', missingDoctor.status === 404, `got ${missingDoctor.status}`);

  const doctorSlots = await request('GET', `/api/doctors/${doctorId}/slots`);
  check('GET /api/doctors/:id/slots works', Array.isArray(doctorSlots.body?.data));
  check('public slots are AVAILABLE only', doctorSlots.body.data.every((s) => s.status === 'AVAILABLE'));
  check('public slots are in the future', doctorSlots.body.data.every((s) => new Date(s.startsAt) > new Date()));

  const reviews = await request('GET', `/api/doctors/${doctorId}/reviews`);
  check('GET /api/doctors/:id/reviews works', Array.isArray(reviews.body?.data));
  if (reviews.body?.data?.length) {
    check('review exposes patient name only', reviews.body.data[0].patientName !== undefined && reviews.body.data[0].email === undefined);
  }

  /* --------------------------- appointments ------------------------------ */
  console.log('\nAppointments (patient)');
  // Pick a doctor that is not the logged-in one and has a free slot
  const targetDoctor = await request('GET', '/api/doctors?specialization=Pediatrics');
  const targetDoctorId = targetDoctor.body.data[0].id;
  const freeSlots = await request('GET', `/api/doctors/${targetDoctorId}/slots`);
  const freeSlot = freeSlots.body.data[0];

  const booking = await request('POST', '/api/appointments', {
    token: patientToken,
    body: { slotId: freeSlot.id, reason: 'Smoke test booking' },
  });
  check('POST /api/appointments books a slot', booking.status === 201, `got ${booking.status} ${booking.body?.message}`);
  const appointmentId = booking.body?.data?.id;
  check('new appointment is PENDING', booking.body?.data?.status === 'PENDING');
  check('fee is copied from the doctor profile', booking.body?.data?.fee === targetDoctor.body.data[0].consultationFee);

  const doubleBook = await request('POST', '/api/appointments', {
    token: patientToken,
    body: { slotId: freeSlot.id, reason: 'Second attempt' },
  });
  check('double booking the same slot returns 409', doubleBook.status === 409, `got ${doubleBook.status}`);

  const doctorCannotBook = await request('POST', '/api/appointments', {
    token: doctorToken,
    body: { slotId: freeSlot.id },
  });
  check('doctor cannot book an appointment (403)', doctorCannotBook.status === 403, `got ${doctorCannotBook.status}`);

  const myAppointments = await request('GET', '/api/appointments/my', { token: patientToken });
  check('GET /api/appointments/my returns the booking', (myAppointments.body?.data ?? []).some((a) => a.id === appointmentId));
  check(
    'patient sees only their own appointments',
    (myAppointments.body?.data ?? []).every((a) => a.patient?.id === booking.body?.data?.patient?.id),
  );

  const otherPatientToken = await login('priya.patient@medislot.test', 'Patient@123');
  const forbiddenAppointment = await request('GET', `/api/appointments/${appointmentId}`, { token: otherPatientToken });
  check('another patient cannot read the appointment (403)', forbiddenAppointment.status === 403, `got ${forbiddenAppointment.status}`);

  const invalidStatus = await request('PATCH', `/api/appointments/${appointmentId}/status`, {
    token: patientToken,
    body: { status: 'COMPLETED' },
  });
  check('patient cannot mark an appointment COMPLETED (403)', invalidStatus.status === 403, `got ${invalidStatus.status}`);

  console.log('\nAppointments (doctor)');
  const doctorAppointments = await request('GET', '/api/appointments/doctor', { token: doctorToken });
  check('GET /api/appointments/doctor works', doctorAppointments.status === 200 && Array.isArray(doctorAppointments.body.data));
  const pendingForDoctor = doctorAppointments.body.data.find((a) => a.status === 'PENDING');

  if (pendingForDoctor) {
    const confirm = await request('PATCH', `/api/appointments/${pendingForDoctor.id}/status`, {
      token: doctorToken,
      body: { status: 'CONFIRMED' },
    });
    check('doctor can CONFIRM a pending appointment', confirm.status === 200 && confirm.body.data.status === 'CONFIRMED', `got ${confirm.status}`);

    const complete = await request('PATCH', `/api/appointments/${pendingForDoctor.id}/status`, {
      token: doctorToken,
      body: { status: 'COMPLETED', doctorNotes: 'Consultation completed.' },
    });
    check('doctor can COMPLETE a confirmed appointment', complete.status === 200 && complete.body.data.status === 'COMPLETED', `got ${complete.status}`);

    const reComplete = await request('PATCH', `/api/appointments/${pendingForDoctor.id}/status`, {
      token: doctorToken,
      body: { status: 'COMPLETED' },
    });
    check('invalid status transition returns 409', reComplete.status === 409, `got ${reComplete.status}`);
  } else {
    check('a pending appointment exists for the doctor', false, 'seed data has none');
  }

  /* ----------------------------- cancellation ---------------------------- */
  console.log('\nCancellation releases the slot');
  const pedsSlots = await request('GET', `/api/doctors/${targetDoctorId}/slots`);
  const slotToCancel = pedsSlots.body.data.find((s) => s.id !== freeSlot.id);
  const toCancel = await request('POST', '/api/appointments', {
    token: patientToken,
    body: { slotId: slotToCancel.id, reason: 'Will cancel this one' },
  });
  const cancelled = await request('PATCH', `/api/appointments/${toCancel.body.data.id}/status`, {
    token: patientToken,
    body: { status: 'CANCELLED' },
  });
  check('patient can CANCEL their appointment', cancelled.status === 200 && cancelled.body.data.status === 'CANCELLED', `got ${cancelled.status}`);
  const slotsAfterCancel = await request('GET', `/api/doctors/${targetDoctorId}/slots`);
  check('cancelled slot is available again', slotsAfterCancel.body.data.some((s) => s.id === slotToCancel.id));

  /* ------------------------------ medicines ------------------------------ */
  console.log('\nPrescriptions');
  const doctorAppts2 = await request('GET', '/api/appointments/doctor?status=COMPLETED&limit=50', { token: doctorToken });
  const completedWithoutRx = [];
  for (const appt of doctorAppts2.body.data) {
    if (!appt.prescription) completedWithoutRx.push(appt);
  }
  if (completedWithoutRx.length) {
    const rx = await request('POST', '/api/prescriptions', {
      token: doctorToken,
      body: {
        appointmentId: completedWithoutRx[0].id,
        diagnosis: 'Acute pharyngitis',
        medicines: [{ name: 'Azithromycin', dosage: '500 mg', frequency: 'Once a day', durationDays: 3 }],
        advice: 'Warm saline gargles twice a day.',
        followUpDate: new Date(Date.now() + 7 * 864e5).toISOString(),
      },
    });
    check('doctor can create a prescription', rx.status === 201, `got ${rx.status} ${rx.body?.message}`);

    const duplicateRx = await request('POST', '/api/prescriptions', {
      token: doctorToken,
      body: {
        appointmentId: completedWithoutRx[0].id,
        diagnosis: 'Duplicate',
        medicines: [{ name: 'X', dosage: '1', frequency: 'Once', durationDays: 1 }],
      },
    });
    check('duplicate prescription returns 409', duplicateRx.status === 409, `got ${duplicateRx.status}`);

    const myRx = await request('GET', '/api/prescriptions/my', { token: patientToken });
    check('GET /api/prescriptions/my works', myRx.status === 200 && Array.isArray(myRx.body.data));
  } else {
    check('a completed appointment without prescription exists', false, 'seed data covered all');
  }

  const rxValidation = await request('POST', '/api/prescriptions', {
    token: doctorToken,
    body: { appointmentId: 'x', diagnosis: '', medicines: [] },
  });
  check('prescription validation returns 422', rxValidation.status === 422, `got ${rxValidation.status}`);

  /* -------------------------------- reviews ------------------------------ */
  console.log('\nReviews');
  const myAppts = await request('GET', '/api/appointments/my?status=COMPLETED&limit=50', { token: patientToken });
  const unreviewed = myAppts.body.data.filter((a) => !a.review);

  if (unreviewed.length) {
    const review = await request('POST', '/api/reviews', {
      token: patientToken,
      body: { appointmentId: unreviewed[0].id, rating: 5, comment: 'Great consultation, very thorough.' },
    });
    check('patient can review a completed appointment', review.status === 201, `got ${review.status} ${review.body?.message}`);

    const dupReview = await request('POST', '/api/reviews', {
      token: patientToken,
      body: { appointmentId: unreviewed[0].id, rating: 4 },
    });
    check('duplicate review returns 409', dupReview.status === 409, `got ${dupReview.status}`);

    const doctorAfterReview = await request('GET', `/api/doctors/${review.body.data.doctorId}`);
    check('doctor rating is recalculated', doctorAfterReview.body.data.ratingCount > 0);
  } else {
    check('an unreviewed completed appointment exists', false, 'none left in seed data');
  }

  const reviewOnPending = await request('POST', '/api/reviews', {
    token: patientToken,
    body: { appointmentId, rating: 5 },
  });
  check('reviewing a non-completed appointment returns 409', reviewOnPending.status === 409, `got ${reviewOnPending.status}`);

  const invalidRating = await request('POST', '/api/reviews', {
    token: patientToken,
    body: { appointmentId, rating: 9 },
  });
  check('rating out of range returns 422', invalidRating.status === 422, `got ${invalidRating.status}`);

  /* --------------------------------- slots ------------------------------- */
  console.log('\nSlot management (doctor)');
  const doctorProfile = await request('GET', '/api/doctors/me', { token: doctorToken });
  check('GET /api/doctors/me works', doctorProfile.status === 200, `got ${doctorProfile.status}`);

  const start = new Date(Date.now() + 20 * 864e5);
  start.setHours(15, 0, 0, 0);
  const singleSlot = await request('POST', '/api/slots', {
    token: doctorToken,
    body: { startsAt: start.toISOString(), durationMin: 30 },
  });
  check('POST /api/slots creates a slot', singleSlot.status === 201, `got ${singleSlot.status} ${singleSlot.body?.message}`);

  const duplicateSlot = await request('POST', '/api/slots', {
    token: doctorToken,
    body: { startsAt: start.toISOString(), durationMin: 30 },
  });
  check('duplicate slot time returns 409', duplicateSlot.status === 409, `got ${duplicateSlot.status}`);

  const pastSlot = await request('POST', '/api/slots', {
    token: doctorToken,
    body: { startsAt: new Date(Date.now() - 864e5).toISOString(), durationMin: 30 },
  });
  check('past slot is rejected (400)', pastSlot.status === 400, `got ${pastSlot.status}`);

  const bulkStart = new Date(Date.now() + 30 * 864e5);
  const bulkEnd = new Date(Date.now() + 32 * 864e5);
  const bulk = await request('POST', '/api/slots/bulk', {
    token: doctorToken,
    body: {
      startDate: bulkStart.toISOString().slice(0, 10),
      endDate: bulkEnd.toISOString().slice(0, 10),
      dailyStartTime: '16:00',
      dailyEndTime: '18:00',
      slotDurationMin: 30,
    },
  });
  check('POST /api/slots/bulk generates slots', bulk.status === 201 && bulk.body.data.created > 0, `got ${bulk.status} ${JSON.stringify(bulk.body?.data)}`);

  const mySlots = await request('GET', '/api/slots/mine', { token: doctorToken });
  check('GET /api/slots/mine works', mySlots.status === 200 && mySlots.body.data.length > 0);

  const blocked = await request('PATCH', `/api/slots/${singleSlot.body.data.id}/block`, { token: doctorToken });
  check('PATCH /api/slots/:id/block works', blocked.status === 200 && blocked.body.data.status === 'BLOCKED', `got ${blocked.status}`);

  const unblocked = await request('PATCH', `/api/slots/${singleSlot.body.data.id}/unblock`, { token: doctorToken });
  check('PATCH /api/slots/:id/unblock works', unblocked.status === 200 && unblocked.body.data.status === 'AVAILABLE');

  // This doctor's own booked slot must be protected from deletion.
  const ownBookedSlot = mySlots.body.data.find((s) => s.status === 'BOOKED');
  if (ownBookedSlot) {
    const deleteBooked = await request('DELETE', `/api/slots/${ownBookedSlot.id}`, { token: doctorToken });
    check('booked slot cannot be deleted (409)', deleteBooked.status === 409, `got ${deleteBooked.status}`);
  } else {
    check('the doctor has a booked slot to test deletion', false, 'no booked slot in seed data');
  }
  const otherDoctorSlot = await request('DELETE', `/api/slots/${freeSlot.id}`, { token: doctorToken });
  check("another doctor's slot cannot be deleted (403)", otherDoctorSlot.status === 403, `got ${otherDoctorSlot.status}`);

  const deletedSlot = await request('DELETE', `/api/slots/${singleSlot.body.data.id}`, { token: doctorToken });
  check('available slot can be deleted', deletedSlot.status === 200, `got ${deletedSlot.status}`);

  const patientHitsSlots = await request('GET', '/api/slots/mine', { token: patientToken });
  check('patient cannot access doctor slot endpoints (403)', patientHitsSlots.status === 403, `got ${patientHitsSlots.status}`);

  const doctorStats = await request('GET', '/api/doctors/me/stats', { token: doctorToken });
  check('GET /api/doctors/me/stats works', doctorStats.status === 200 && typeof doctorStats.body.data.totalAppointments === 'number');

  /* --------------------------------- admin ------------------------------- */
  console.log('\nAdmin');
  const stats = await request('GET', '/api/admin/stats', { token: adminToken });
  check('GET /api/admin/stats works', stats.status === 200, `got ${stats.status}`);
  check('stats include a 7-day series', stats.body.data.appointments.last7Days.length === 7);
  check('stats include revenue', typeof stats.body.data.revenue === 'number');

  const patientHitsAdmin = await request('GET', '/api/admin/stats', { token: patientToken });
  check('patient cannot read admin stats (403)', patientHitsAdmin.status === 403, `got ${patientHitsAdmin.status}`);

  const users = await request('GET', '/api/admin/users?limit=50', { token: adminToken });
  check('GET /api/admin/users works', users.status === 200 && users.body.data.length > 0);
  check('user list never leaks password hashes', users.body.data.every((u) => u.passwordHash === undefined));

  const pendingDoctors = await request('GET', '/api/admin/doctors?verified=false', { token: adminToken });
  check('pending doctor verification list works', pendingDoctors.status === 200 && pendingDoctors.body.data.length >= 1);

  const doctorToVerify = pendingDoctors.body.data[0];
  const verified = await request('PATCH', `/api/admin/doctors/${doctorToVerify.id}/verify`, {
    token: adminToken,
    body: { isVerified: true },
  });
  check('admin can verify a doctor', verified.status === 200 && verified.body.data.isVerified === true);
  const publicAfterVerify = await request('GET', '/api/doctors?limit=50');
  check('verified doctor appears in the public directory', publicAfterVerify.body.data.some((d) => d.id === doctorToVerify.id));

  const deactivate = await request('PATCH', `/api/admin/users/${doctorToVerify.userId}/status`, {
    token: adminToken,
    body: { isActive: false },
  });
  check('admin can deactivate a user', deactivate.status === 200 && deactivate.body.data.isActive === false);

  const deactivatedLogin = await request('POST', '/api/auth/login', {
    body: { email: doctorToVerify.email, password: 'Test@12345' },
  });
  check('deactivated user cannot log in (403)', deactivatedLogin.status === 403, `got ${deactivatedLogin.status}`);

  const selfDeactivate = await request('PATCH', `/api/admin/users/${stats.body.data ? (await request('GET', '/api/auth/me', { token: adminToken })).body.data.id : ''}/status`, {
    token: adminToken,
    body: { isActive: false },
  });
  check('admin cannot deactivate themselves (400)', selfDeactivate.status === 400, `got ${selfDeactivate.status}`);

  const allAppointments = await request('GET', '/api/appointments', { token: adminToken });
  check('GET /api/appointments (admin) works', allAppointments.status === 200 && allAppointments.body.data.length > 0);

  /* ------------------------------- 404 & 405 ----------------------------- */
  console.log('\nError handling');
  const unknownRoute = await request('GET', '/api/nope');
  check('unknown route returns 404 JSON', unknownRoute.status === 404 && unknownRoute.body.success === false);

  console.log(`\n${'-'.repeat(52)}`);
  console.log(`Result: ${passed} passed, ${failed} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error('\nTest run crashed:', error);
  process.exitCode = 1;
});
