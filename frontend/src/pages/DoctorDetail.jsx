import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { Alert, Avatar, EmptyState, Field, Spinner, StarRating, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { dateKey, dayLabel, formatCurrency, formatDate, formatTime } from '../utils/format';

export default function DoctorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [doctor, setDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [doctorRes, slotsRes, reviewsRes] = await Promise.all([
          api.get(`/api/doctors/${id}`),
          api.get(`/api/doctors/${id}/slots`),
          api.get(`/api/doctors/${id}/reviews?limit=6`),
        ]);
        if (cancelled) return;
        setDoctor(doctorRes.data.data);
        setSlots(slotsRes.data.data);
        setReviews(reviewsRes.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Group available slots by calendar day for a realistic booking calendar.
  const slotsByDay = useMemo(() => {
    const groups = new Map();
    slots.forEach((slot) => {
      const key = dateKey(slot.startsAt);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(slot);
    });
    return [...groups.entries()];
  }, [slots]);

  const canBook = isAuthenticated && user?.role === 'PATIENT';

  const handleBook = async () => {
    if (!selectedSlot) return;

    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/doctors/${id}` } });
      return;
    }

    setBooking(true);
    setBookingError('');
    try {
      const { data } = await api.post('/api/appointments', {
        slotId: selectedSlot.id,
        reason: reason.trim() || undefined,
      });
      toast.success('Appointment booked. Waiting for the doctor to confirm.');
      navigate(`/appointments/${data.data.id}`);
    } catch (err) {
      const message = getErrorMessage(err);
      setBookingError(message);
      toast.error(message);
      // The slot may have been taken while this page was open - refresh the list.
      try {
        const { data } = await api.get(`/api/doctors/${id}/slots`);
        setSlots(data.data);
        setSelectedSlot(null);
      } catch {
        /* keep the original error visible */
      }
    } finally {
      setBooking(false);
    }
  };

  if (loading) return <Spinner label="Loading doctor profile" />;

  if (error || !doctor) {
    return (
      <div className="card">
        <EmptyState
          icon="stethoscope"
          title="Doctor not available"
          message={error || 'This doctor profile could not be found or is not yet verified.'}
          action={
            <Link to="/doctors" className="btn btn-primary btn-sm">
              Back to all doctors
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <>
      <div className="breadcrumb">
        <Link to="/doctors">Doctors</Link> / {doctor.name}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.9fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card card-pad">
            <div className="row" style={{ alignItems: 'flex-start', gap: '1rem' }}>
              <Avatar src={doctor.avatarUrl} name={doctor.name} size="lg" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h1 style={{ fontSize: '1.5rem', marginBottom: '0.15rem' }}>{doctor.name}</h1>
                <div className="doctor-spec" style={{ fontSize: '0.95rem' }}>
                  {doctor.specialization}
                </div>
                <div className="mt-1">
                  <StarRating rating={doctor.ratingAvg} count={doctor.ratingCount} />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="fee" style={{ fontSize: '1.3rem' }}>
                  {formatCurrency(doctor.consultationFee)}
                </div>
                <small>per consultation</small>
              </div>
            </div>

            <div className="divider" />

            <div className="info-grid">
              <div className="info-item">
                <div className="label">Qualification</div>
                <div className="value">{doctor.qualification}</div>
              </div>
              <div className="info-item">
                <div className="label">Experience</div>
                <div className="value">{doctor.experienceYears} years</div>
              </div>
              <div className="info-item">
                <div className="label">Clinic</div>
                <div className="value">{doctor.clinicName || '—'}</div>
              </div>
              <div className="info-item">
                <div className="label">Open slots</div>
                <div className="value">{doctor.availableSlotCount}</div>
              </div>
            </div>

            {doctor.bio && (
              <>
                <div className="divider" />
                <h3>About</h3>
                <p className="small" style={{ margin: 0 }}>
                  {doctor.bio}
                </p>
              </>
            )}

            {doctor.clinicAddress && (
              <p className="small muted mt-2" style={{ margin: 0 }}>
                Clinic address: {doctor.clinicAddress}
              </p>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Patient reviews</h3>
              <StarRating rating={doctor.ratingAvg} count={doctor.ratingCount} />
            </div>
            {reviews.length === 0 ? (
              <EmptyState icon="chat" title="No reviews yet" message="Reviews appear after a patient completes a consultation." />
            ) : (
              <div>
                {reviews.map((review) => (
                  <div className="list-row" key={review.id} style={{ alignItems: 'flex-start' }}>
                    <Avatar src={review.patientAvatarUrl} name={review.patientName} size="sm" />
                    <div className="list-row-main">
                      <p className="list-row-title">{review.patientName}</p>
                      <span className="stars" aria-label={`${review.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span key={star} className={star <= review.rating ? '' : 'empty'}>
                            ★
                          </span>
                        ))}
                      </span>
                      {review.comment && (
                        <p className="small" style={{ margin: '0.25rem 0 0' }}>
                          {review.comment}
                        </p>
                      )}
                      <small>{formatDate(review.createdAt)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* ------------------------------ booking ------------------------------ */}
        <aside className="card" style={{ position: 'sticky', top: '86px' }}>
          <div className="card-head">
            <h3>Book a slot</h3>
            <span className="badge badge-success">{slots.length} available</span>
          </div>
          <div className="card-body">
            {!isAuthenticated && (
              <Alert variant="info">
                <Link to="/login">Log in</Link> or <Link to="/register">create a patient account</Link> to book this doctor.
              </Alert>
            )}

            {isAuthenticated && !canBook && (
              <Alert variant="warn">
                You are signed in as {user?.role?.toLowerCase()}. Only patient accounts can book consultations.
              </Alert>
            )}

            {slots.length === 0 ? (
              <EmptyState icon="calendar" title="No open slots" message="This doctor has not published future slots yet. Please check back later." />
            ) : (
              <>
                <div style={{ maxHeight: '340px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                  {slotsByDay.map(([key, daySlots]) => (
                    <div key={key}>
                      <div className="slot-date-label">
                        {dayLabel(daySlots[0].startsAt)} <small>· {formatDate(daySlots[0].startsAt)}</small>
                      </div>
                      <div className="slot-grid">
                        {daySlots.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            className={`slot-btn ${selectedSlot?.id === slot.id ? 'selected' : ''}`}
                            onClick={() => setSelectedSlot(slot)}
                            disabled={!canBook}
                          >
                            {formatTime(slot.startsAt)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {selectedSlot && (
                  <div className="mt-3">
                    <div className="card card-pad" style={{ background: '#f0fdfa', borderColor: '#99f6e4' }}>
                      <div className="row-between">
                        <span className="small strong">Selected</span>
                        <StatusBadge status="AVAILABLE" />
                      </div>
                      <div className="small">
                        {formatDate(selectedSlot.startsAt)} · {formatTime(selectedSlot.startsAt)} –{' '}
                        {formatTime(selectedSlot.endsAt)}
                      </div>
                      <div className="strong mt-1">{formatCurrency(doctor.consultationFee)}</div>
                    </div>

                    <div className="mt-2">
                      <Field label="Reason for visit (optional)" htmlFor="reason" hint="Helps the doctor prepare for your consultation.">
                        <textarea
                          id="reason"
                          maxLength={500}
                          placeholder="e.g. Persistent headache for the past week"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          disabled={!canBook}
                        />
                      </Field>
                    </div>

                    {bookingError && (
                      <Alert variant="error" title="Booking failed">
                        {bookingError}
                      </Alert>
                    )}

                    <button type="button" className="btn btn-primary btn-block mt-1" onClick={handleBook} disabled={!canBook || booking}>
                      {booking ? <Spinner small /> : null}
                      {booking ? 'Booking…' : 'Confirm booking'}
                    </button>
                    <p className="small muted mt-1" style={{ margin: 0 }}>
                      Pay at the clinic. Free cancellation until the consultation starts.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
