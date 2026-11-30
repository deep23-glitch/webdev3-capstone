import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import AppointmentCard from '../../components/AppointmentCard';
import { Alert, EmptyState, Spinner, StatCard } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatTime } from '../../utils/format';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [prescriptionCount, setPrescriptionCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [appointmentsRes, prescriptionsRes] = await Promise.all([
          api.get('/api/appointments/my?limit=50'),
          api.get('/api/prescriptions/my?limit=1'),
        ]);
        if (cancelled) return;
        setAppointments(appointmentsRes.data.data);
        setPrescriptionCount(prescriptionsRes.data.meta.total);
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
  }, []);

  if (loading) return <Spinner label="Loading your dashboard" />;

  const now = Date.now();
  const upcoming = appointments
    .filter((item) => ['PENDING', 'CONFIRMED'].includes(item.status) && new Date(item.slot?.startsAt).getTime() >= now)
    .sort((a, b) => new Date(a.slot.startsAt) - new Date(b.slot.startsAt));
  const completed = appointments.filter((item) => item.status === 'COMPLETED');
  const next = upcoming[0];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {user?.name?.split(' ')[0]} 👋</h1>
          <p>Here is a summary of your healthcare activity.</p>
        </div>
        <Link to="/doctors" className="btn btn-primary">
          Book new appointment
        </Link>
      </div>

      {error && <Alert variant="error" title="Could not load your data">{error}</Alert>}

      <div className="grid grid-4 section">
        <StatCard label="Upcoming" value={upcoming.length} hint="confirmed or pending" icon="calendar" />
        <StatCard label="Completed visits" value={completed.length} hint="all time" icon="check" />
        <StatCard label="Prescriptions" value={prescriptionCount} hint="available to download" icon="pill" />
        <StatCard label="Total bookings" value={appointments.length} hint="including cancelled" icon="folder" />
      </div>

      {next && (
        <section className="card card-pad section" style={{ background: 'linear-gradient(135deg, #0f766e, #0d9488)', color: '#fff', border: 'none' }}>
          <div className="row-between">
            <div>
              <span className="hero-badge" style={{ marginBottom: '0.6rem' }}>Your next appointment</span>
              <h2 style={{ color: '#fff', marginBottom: '0.2rem' }}>{next.doctor?.name}</h2>
              <p style={{ color: 'rgba(255,255,255,0.85)', margin: 0 }}>
                {next.doctor?.specialization} · {formatDate(next.slot?.startsAt)} at {formatTime(next.slot?.startsAt)}
              </p>
            </div>
            <Link to={`/appointments/${next.id}`} className="btn btn-primary">
              View details
            </Link>
          </div>
        </section>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <section className="card">
          <div className="card-head">
            <h3>Upcoming appointments</h3>
            <Link to="/patient/appointments" className="btn btn-ghost btn-sm">
              View all
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="No upcoming appointments"
              message="Find a doctor and reserve a consultation slot."
              action={
                <Link to="/doctors" className="btn btn-primary btn-sm">
                  Find a doctor
                </Link>
              }
            />
          ) : (
            upcoming.slice(0, 4).map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} perspective="PATIENT" />
            ))
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Recent history</h3>
          </div>
          {appointments.length === 0 ? (
            <EmptyState icon="folder" title="Nothing here yet" message="Your past consultations will appear here." />
          ) : (
            appointments
              .filter((item) => !upcoming.includes(item))
              .slice(0, 4)
              .map((appointment) => (
                <AppointmentCard key={appointment.id} appointment={appointment} perspective="PATIENT" />
              ))
          )}
        </section>
      </div>
    </>
  );
}
