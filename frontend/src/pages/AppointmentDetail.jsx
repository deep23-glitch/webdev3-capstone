import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { Alert, Avatar, Field, Modal, Spinner, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../utils/format';

const EMPTY_MEDICINE = { name: '', dosage: '', frequency: '', durationDays: 5 };

export default function AppointmentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // prescription modal
  const [rxOpen, setRxOpen] = useState(false);
  const [rx, setRx] = useState({
    diagnosis: '',
    advice: '',
    followUpDate: '',
    medicines: [{ ...EMPTY_MEDICINE }],
  });

  // review modal
  const [reviewOpen, setReviewOpen] = useState(false);
  const [review, setReview] = useState({ rating: 5, comment: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/appointments/${id}`);
      setAppointment(data.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (status, successMessage) => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/api/appointments/${id}/status`, { status });
      setAppointment(data.data);
      toast.success(successMessage);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitPrescription = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/api/prescriptions', {
        appointmentId: id,
        diagnosis: rx.diagnosis,
        advice: rx.advice || undefined,
        followUpDate: rx.followUpDate ? new Date(rx.followUpDate).toISOString() : undefined,
        medicines: rx.medicines
          .filter((medicine) => medicine.name.trim())
          .map((medicine) => ({ ...medicine, durationDays: Number(medicine.durationDays) })),
      });
      toast.success('Prescription saved');
      setRxOpen(false);
      setRx({ diagnosis: '', advice: '', followUpDate: '', medicines: [{ ...EMPTY_MEDICINE }] });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/api/reviews', {
        appointmentId: id,
        rating: Number(review.rating),
        comment: review.comment || undefined,
      });
      toast.success('Thanks for your feedback!');
      setReviewOpen(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updateMedicine = (index, key) => (event) =>
    setRx((prev) => ({
      ...prev,
      medicines: prev.medicines.map((medicine, i) =>
        i === index ? { ...medicine, [key]: event.target.value } : medicine,
      ),
    }));

  if (loading) return <Spinner label="Loading appointment" />;

  if (error || !appointment) {
    return (
      <div className="card card-pad">
        <Alert variant="error" title="Appointment unavailable">
          {error || 'This appointment could not be found.'}
        </Alert>
        <Link to="/" className="btn btn-outline btn-sm">
          Back to home
        </Link>
      </div>
    );
  }

  const isPatient = user?.role === 'PATIENT';
  const isDoctor = user?.role === 'DOCTOR';
  const isAdmin = user?.role === 'ADMIN';
  const { status } = appointment;

  const canCancel = ['PENDING', 'CONFIRMED'].includes(status) && (isPatient || isDoctor || isAdmin);
  const canConfirm = isDoctor && status === 'PENDING';
  const canComplete = isDoctor && status === 'CONFIRMED';
  const canNoShow = isDoctor && status === 'CONFIRMED';
  const canPrescribe = isDoctor && ['CONFIRMED', 'COMPLETED'].includes(status) && !appointment.prescription;
  const canReview = isPatient && status === 'COMPLETED' && !appointment.review;

  const backLink = isPatient ? '/patient/appointments' : isDoctor ? '/doctor/appointments' : '/admin';

  return (
    <>
      <div className="breadcrumb">
        <Link to={backLink}>Appointments</Link> / #{appointment.id.slice(-8)}
      </div>

      <div className="page-head">
        <div>
          <h1>Appointment details</h1>
          <p>
            #{appointment.id.slice(-8)} · booked {formatDate(appointment.createdAt)}
          </p>
        </div>
        <div className="row">
          <StatusBadge status={status} />
          <Link to={backLink} className="btn btn-outline btn-sm">
            Back
          </Link>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.7fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card">
            <div className="card-head">
              <h3>Consultation</h3>
            </div>
            <div className="card-body stack" style={{ gap: '1rem' }}>
              <div className="row" style={{ gap: '0.9rem', alignItems: 'flex-start' }}>
                <Avatar
                  src={isPatient ? appointment.doctor?.avatarUrl : appointment.patient?.avatarUrl}
                  name={isPatient ? appointment.doctor?.name : appointment.patient?.name}
                />
                <div>
                  <div className="strong">
                    {isPatient ? appointment.doctor?.name : appointment.patient?.name}
                  </div>
                  <div className="small muted">
                    {isPatient ? appointment.doctor?.specialization : 'Patient'}
                  </div>
                </div>
              </div>

              <div className="info-grid">
                <div className="info-item">
                  <div className="label">Date</div>
                  <div className="value">{formatDate(appointment.slot?.startsAt)}</div>
                </div>
                <div className="info-item">
                  <div className="label">Time</div>
                  <div className="value">
                    {formatTime(appointment.slot?.startsAt)} – {formatTime(appointment.slot?.endsAt)}
                  </div>
                </div>
                <div className="info-item">
                  <div className="label">Fee</div>
                  <div className="value">{formatCurrency(appointment.fee)}</div>
                </div>
                <div className="info-item">
                  <div className="label">Clinic</div>
                  <div className="value">{appointment.doctor?.clinicName || '—'}</div>
                </div>
              </div>

              {appointment.doctor?.clinicAddress && (
                <div className="small muted">Clinic address: {appointment.doctor.clinicAddress}</div>
              )}

              {appointment.reason && (
                <>
                  <div className="divider" />
                  <div>
                    <div className="label small strong">Reason for visit</div>
                    <p className="small" style={{ margin: '0.25rem 0 0' }}>
                      {appointment.reason}
                    </p>
                  </div>
                </>
              )}

              {appointment.doctorNotes && (
                <div>
                  <div className="label small strong">Doctor&apos;s notes</div>
                  <p className="small" style={{ margin: '0.25rem 0 0' }}>
                    {appointment.doctorNotes}
                  </p>
                </div>
              )}
            </div>
          </section>

          {appointment.prescription ? (
            <section className="card">
              <div className="card-head">
                <h3>Prescription</h3>
                <small>Issued {formatDateTime(appointment.prescription.createdAt)}</small>
              </div>
              <div className="card-body">
                <div className="mb-2">
                  <div className="label small strong">Diagnosis</div>
                  <p className="small" style={{ margin: '0.2rem 0 0' }}>
                    {appointment.prescription.diagnosis}
                  </p>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointment.prescription.medicines.map((medicine, index) => (
                        <tr key={`${medicine.name}-${index}`}>
                          <td className="strong">{medicine.name}</td>
                          <td>{medicine.dosage}</td>
                          <td>{medicine.frequency}</td>
                          <td>{medicine.durationDays} days</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {appointment.prescription.advice && (
                  <p className="small mt-2" style={{ marginBottom: 0 }}>
                    <span className="strong">Advice: </span>
                    {appointment.prescription.advice}
                  </p>
                )}
                {appointment.prescription.followUpDate && (
                  <p className="small muted" style={{ margin: '0.4rem 0 0' }}>
                    Follow-up suggested on {formatDate(appointment.prescription.followUpDate)}
                  </p>
                )}
              </div>
            </section>
          ) : (
            <section className="card card-pad">
              <h3>Prescription</h3>
              <p className="small muted" style={{ margin: 0 }}>
                No prescription has been issued yet. It appears here after your consultation.
              </p>
            </section>
          )}

          {appointment.review && (
            <section className="card card-pad">
              <h3>Your review</h3>
              <span className="stars" aria-label={`${appointment.review.rating} out of 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <span key={star} className={star <= appointment.review.rating ? '' : 'empty'}>
                    ★
                  </span>
                ))}
              </span>
              {appointment.review.comment && <p className="small" style={{ margin: '0.4rem 0 0' }}>{appointment.review.comment}</p>}
            </section>
          )}
        </div>

        <aside className="card">
          <div className="card-head">
            <h3>Actions</h3>
          </div>
          <div className="card-body stack" style={{ gap: '0.6rem' }}>
            {!canCancel && !canConfirm && !canComplete && !canPrescribe && !canReview && !canNoShow && (
              <p className="small muted" style={{ margin: 0 }}>
                No actions are available for this appointment in its current state.
              </p>
            )}

            {canConfirm && (
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={busy}
                onClick={() => changeStatus('CONFIRMED', 'Appointment confirmed')}
              >
                Confirm appointment
              </button>
            )}

            {canComplete && (
              <button
                type="button"
                className="btn btn-success btn-block"
                disabled={busy}
                onClick={() => changeStatus('COMPLETED', 'Appointment marked as completed')}
              >
                Mark as completed
              </button>
            )}

            {canPrescribe && (
              <button type="button" className="btn btn-outline btn-block" onClick={() => setRxOpen(true)}>
                Write prescription
              </button>
            )}

            {canReview && (
              <button type="button" className="btn btn-primary btn-block" onClick={() => setReviewOpen(true)}>
                Rate this consultation
              </button>
            )}

            {canNoShow && (
              <button
                type="button"
                className="btn btn-outline btn-block"
                disabled={busy}
                onClick={() => changeStatus('NO_SHOW', 'Patient marked as no-show')}
              >
                Patient did not attend
              </button>
            )}

            {canCancel && (
              <button
                type="button"
                className="btn btn-danger btn-block"
                disabled={busy}
                onClick={() => changeStatus('CANCELLED', 'Appointment cancelled')}
              >
                Cancel appointment
              </button>
            )}

            <div className="divider" />
            <p className="small muted" style={{ margin: 0 }}>
              Booking reference
              <br />
              <span className="mono">{appointment.id}</span>
            </p>
          </div>
        </aside>
      </div>

      {/* ---------------------------- prescription modal --------------------------- */}
      <Modal
        open={rxOpen}
        title="Write prescription"
        onClose={() => setRxOpen(false)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setRxOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="rx-form" className="btn btn-primary" disabled={busy}>
              Save prescription
            </button>
          </>
        }
      >
        <form id="rx-form" onSubmit={submitPrescription} className="form-grid single">
          <Field label="Diagnosis" htmlFor="diagnosis">
            <input
              id="diagnosis"
              required
              maxLength={500}
              placeholder="e.g. Acute pharyngitis"
              value={rx.diagnosis}
              onChange={(event) => setRx((prev) => ({ ...prev, diagnosis: event.target.value }))}
            />
          </Field>

          <div>
            <label className="small strong" style={{ display: 'block', marginBottom: '0.4rem' }}>
              Medicines
            </label>
            {rx.medicines.map((medicine, index) => (
              <div key={index} className="card card-pad" style={{ padding: '0.75rem', marginBottom: '0.6rem' }}>
                <div className="form-grid">
                  <Field label="Name" htmlFor={`med-name-${index}`}>
                    <input
                      id={`med-name-${index}`}
                      required
                      placeholder="Paracetamol"
                      value={medicine.name}
                      onChange={updateMedicine(index, 'name')}
                    />
                  </Field>
                  <Field label="Dosage" htmlFor={`med-dosage-${index}`}>
                    <input
                      id={`med-dosage-${index}`}
                      required
                      placeholder="500 mg"
                      value={medicine.dosage}
                      onChange={updateMedicine(index, 'dosage')}
                    />
                  </Field>
                  <Field label="Frequency" htmlFor={`med-freq-${index}`}>
                    <input
                      id={`med-freq-${index}`}
                      required
                      placeholder="Twice a day after meals"
                      value={medicine.frequency}
                      onChange={updateMedicine(index, 'frequency')}
                    />
                  </Field>
                  <Field label="Days" htmlFor={`med-days-${index}`}>
                    <input
                      id={`med-days-${index}`}
                      type="number"
                      min="1"
                      max="365"
                      required
                      value={medicine.durationDays}
                      onChange={updateMedicine(index, 'durationDays')}
                    />
                  </Field>
                </div>
                {rx.medicines.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm mt-1"
                    onClick={() =>
                      setRx((prev) => ({ ...prev, medicines: prev.medicines.filter((_, i) => i !== index) }))
                    }
                  >
                    Remove medicine
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setRx((prev) => ({ ...prev, medicines: [...prev.medicines, { ...EMPTY_MEDICINE }] }))}
            >
              + Add another medicine
            </button>
          </div>

          <Field label="Advice" htmlFor="advice">
            <textarea
              id="advice"
              maxLength={1000}
              placeholder="Diet, rest, warning signs to watch for…"
              value={rx.advice}
              onChange={(event) => setRx((prev) => ({ ...prev, advice: event.target.value }))}
            />
          </Field>

          <Field label="Follow-up date" htmlFor="followUpDate" hint="Optional">
            <input
              id="followUpDate"
              type="date"
              value={rx.followUpDate}
              onChange={(event) => setRx((prev) => ({ ...prev, followUpDate: event.target.value }))}
            />
          </Field>
        </form>
      </Modal>

      {/* -------------------------------- review modal ------------------------------ */}
      <Modal
        open={reviewOpen}
        title="Rate your consultation"
        onClose={() => setReviewOpen(false)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setReviewOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="review-form" className="btn btn-primary" disabled={busy}>
              Submit review
            </button>
          </>
        }
      >
        <form id="review-form" onSubmit={submitReview} className="form-grid single">
          <Field label="Rating" htmlFor="rating">
            <select id="rating" value={review.rating} onChange={(event) => setReview((prev) => ({ ...prev, rating: event.target.value }))}>
              <option value="5">5 — Excellent</option>
              <option value="4">4 — Good</option>
              <option value="3">3 — Average</option>
              <option value="2">2 — Poor</option>
              <option value="1">1 — Very poor</option>
            </select>
          </Field>
          <Field label="Comment" htmlFor="comment" hint="Optional, visible to other patients.">
            <textarea
              id="comment"
              maxLength={500}
              value={review.comment}
              onChange={(event) => setReview((prev) => ({ ...prev, comment: event.target.value }))}
            />
          </Field>
        </form>
      </Modal>
    </>
  );
}
