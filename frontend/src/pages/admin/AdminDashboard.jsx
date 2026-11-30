import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import { Alert, BarChart, Spinner, StatCard, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate, formatTime } from '../../utils/format';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const { data } = await api.get('/api/admin/stats');
        if (!cancelled) {
          setStats(data.data);
          setError('');
        }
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

  if (loading) return <Spinner label="Loading platform statistics" />;
  if (error) return <Alert variant="error" title="Could not load statistics">{error}</Alert>;

  const maxSpecialization = Math.max(1, ...stats.specializations.map((item) => item.doctors));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Platform overview</h1>
          <p>Signed in as {user?.name} · administrator</p>
        </div>
        <div className="row">
          <Link to="/admin/doctors" className="btn btn-outline">
            Doctor approvals
          </Link>
          <Link to="/admin/users" className="btn btn-primary">
            Manage users
          </Link>
        </div>
      </div>

      {stats.users.pendingVerification > 0 && (
        <Alert variant="warn" title={`${stats.users.pendingVerification} doctor profile(s) awaiting verification`}>
          New doctors stay hidden from patients until you approve them. <Link to="/admin/doctors?verified=false">Review now</Link>
        </Alert>
      )}

      <div className="grid grid-4 section">
        <StatCard label="Total users" value={stats.users.total} hint={`${stats.users.active} active`} icon="users" />
        <StatCard label="Patients" value={stats.users.patients} hint="registered accounts" icon="users" />
        <StatCard label="Doctors" value={stats.users.doctors} hint={`${stats.users.pendingVerification} pending`} icon="stethoscope" />
        <StatCard label="Revenue" value={formatCurrency(stats.revenue)} hint="completed consultations" icon="rupee" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card">
            <div className="card-head">
              <h3>Appointments in the last 7 days</h3>
              <small>{stats.appointments.total} total bookings</small>
            </div>
            <div className="card-body">
              <BarChart data={stats.appointments.last7Days} />
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Recent bookings</h3>
              <Link to="/admin" className="btn btn-ghost btn-sm" onClick={(event) => event.preventDefault()}>
                {stats.appointments.byStatus.PENDING} pending
              </Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Scheduled</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentAppointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td className="strong">{appointment.patientName}</td>
                      <td>{appointment.doctorName}</td>
                      <td className="small">
                        {formatDate(appointment.startsAt)} · {formatTime(appointment.startsAt)}
                      </td>
                      <td>
                        <StatusBadge status={appointment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card card-pad">
            <h3>Appointments by status</h3>
            {Object.entries(stats.appointments.byStatus).map(([status, count]) => (
              <div className="progress-row" key={status}>
                <span style={{ width: 92 }} className="small">
                  {status.replace('_', ' ').toLowerCase()}
                </span>
                <span className="progress-track">
                  <span
                    className="progress-fill"
                    style={{
                      width: `${Math.round((count / Math.max(1, stats.appointments.total)) * 100)}%`,
                      display: 'block',
                    }}
                  />
                </span>
                <strong className="small">{count}</strong>
              </div>
            ))}
          </section>

          <section className="card card-pad">
            <h3>Top rated doctors</h3>
            {stats.topDoctors.length === 0 ? (
              <p className="small muted">No verified doctors yet.</p>
            ) : (
              stats.topDoctors.map((doctor) => (
                <div className="row-between" key={doctor.id} style={{ padding: '0.4rem 0' }}>
                  <div>
                    <div className="small strong">{doctor.name}</div>
                    <small className="muted">{doctor.specialization}</small>
                  </div>
                  <span className="badge badge-success">
                    {doctor.ratingAvg.toFixed(1)}★ · {doctor.ratingCount}
                  </span>
                </div>
              ))
            )}
          </section>

          <section className="card card-pad">
            <h3>Doctors by speciality</h3>
            {stats.specializations.map((item) => (
              <div className="progress-row" key={item.name}>
                <span style={{ width: 110 }} className="small">
                  {item.name}
                </span>
                <span className="progress-track">
                  <span
                    className="progress-fill"
                    style={{ width: `${Math.round((item.doctors / maxSpecialization) * 100)}%`, display: 'block' }}
                  />
                </span>
                <strong className="small">{item.doctors}</strong>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
