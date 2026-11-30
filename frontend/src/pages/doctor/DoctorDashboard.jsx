import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import AppointmentCard from '../../components/AppointmentCard';
import { Alert, BarChart, EmptyState, Spinner, StatCard, StarRating } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, formatTime } from '../../utils/format';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [statsRes, appointmentsRes] = await Promise.all([
        api.get('/api/doctors/me/stats'),
        api.get('/api/appointments/doctor?limit=50'),
      ]);
      setStats(statsRes.data.data);
      setAppointments(appointmentsRes.data.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (appointment, status) => {
    setBusyId(appointment.id);
    try {
      await api.patch(`/api/appointments/${appointment.id}/status`, { status });
      toast.success(`Appointment ${status.toLowerCase()}`);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner label="Loading your dashboard" />;

  const todayKey = new Date().toDateString();
  const todays = appointments.filter(
    (appointment) => appointment.slot && new Date(appointment.slot.startsAt).toDateString() === todayKey,
  );
  const pending = appointments.filter((appointment) => appointment.status === 'PENDING');
  const statusChart = stats
    ? Object.entries(stats.appointmentsByStatus).map(([label, value]) => ({ date: label, appointments: value }))
    : [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Welcome, {user?.name}</h1>
          <p>Your consultation activity at a glance.</p>
        </div>
        <div className="row">
          <Link to="/doctor/slots" className="btn btn-outline">
            Manage slots
          </Link>
          <Link to="/doctor/appointments" className="btn btn-primary">
            All appointments
          </Link>
        </div>
      </div>

      {user?.doctorProfile && user.doctorProfile.isVerified === false && (
        <Alert variant="warn" title="Profile pending verification">
          An administrator must approve your profile before patients can find and book you. You can still publish slots
          and edit your details in the meantime.
        </Alert>
      )}

      {error && <Alert variant="error" title="Could not load dashboard">{error}</Alert>}

      {stats && (
        <div className="grid grid-4 section">
          <StatCard label="Today" value={stats.todayAppointments} hint="appointments" icon="calendar" />
          <StatCard label="Pending" value={stats.appointmentsByStatus.PENDING} hint="awaiting your confirmation" icon="clock" />
          <StatCard label="Patients" value={stats.uniquePatients} hint="unique patients seen" icon="users" />
          <StatCard label="Earnings" value={formatCurrency(stats.earnings)} hint="from completed visits" icon="rupee" />
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card">
            <div className="card-head">
              <h3>Today&apos;s schedule</h3>
              <small>{formatDate(new Date())}</small>
            </div>
            {todays.length === 0 ? (
              <EmptyState
                icon="coffee"
                title="Nothing scheduled today"
                message="Publish new slots so patients can book a consultation."
                action={
                  <Link to="/doctor/slots" className="btn btn-outline btn-sm">
                    Open slot manager
                  </Link>
                }
              />
            ) : (
              todays
                .sort((a, b) => new Date(a.slot.startsAt) - new Date(b.slot.startsAt))
                .map((appointment) => (
                  <div className="list-row" key={appointment.id} style={{ padding: '0.75rem 1.25rem' }}>
                    <div style={{ minWidth: 64 }}>
                      <div className="strong small">{formatTime(appointment.slot.startsAt)}</div>
                      <small>{appointment.slot ? '' : ''}</small>
                    </div>
                    <div className="list-row-main">
                      <p className="list-row-title">{appointment.patient?.name}</p>
                      <p className="list-row-sub">{appointment.reason || 'No reason provided'}</p>
                    </div>
                    <Link to={`/appointments/${appointment.id}`} className="btn btn-outline btn-sm">
                      Open
                    </Link>
                  </div>
                ))
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Requests awaiting confirmation</h3>
              <span className="badge badge-pending">{pending.length}</span>
            </div>
            {pending.length === 0 ? (
              <EmptyState icon="check" title="All caught up" message="No pending booking requests." />
            ) : (
              pending.slice(0, 5).map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  perspective="DOCTOR"
                  actions={
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === appointment.id}
                      onClick={() => changeStatus(appointment, 'CONFIRMED')}
                    >
                      {busyId === appointment.id ? '…' : 'Confirm'}
                    </button>
                  }
                />
              ))
            )}
          </section>
        </div>

        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card card-pad">
            <h3>Reputation</h3>
            <div className="row-between">
              <StarRating rating={stats?.ratingAvg ?? 0} count={stats?.ratingCount ?? 0} />
              <span className="small muted">{stats?.completedAppointments ?? 0} completed</span>
            </div>
            <div className="divider" />
            <div className="info-grid">
              <div className="info-item">
                <div className="label">Open slots</div>
                <div className="value">{stats?.upcomingAvailableSlots ?? 0}</div>
              </div>
              <div className="info-item">
                <div className="label">Total bookings</div>
                <div className="value">{stats?.totalAppointments ?? 0}</div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Appointments by status</h3>
            </div>
            <div className="card-body">
              <BarChart data={statusChart} labelFormatter={(raw) => String(raw).replace('_', ' ')} />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
