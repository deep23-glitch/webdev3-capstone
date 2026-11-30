import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import AppointmentCard from '../../components/AppointmentCard';
import { Alert, EmptyState, Pagination, Spinner } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const TABS = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function MyAppointments() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [appointments, setAppointments] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (status) params.set('status', status);
      const { data } = await api.get(`/api/appointments/my?${params.toString()}`);
      setAppointments(data.data);
      setMeta(data.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (appointment) => {
    if (!window.confirm('Cancel this appointment? The slot will be released for other patients.')) return;
    setBusyId(appointment.id);
    try {
      await api.patch(`/api/appointments/${appointment.id}/status`, { status: 'CANCELLED' });
      toast.success('Appointment cancelled');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My appointments</h1>
          <p>Track upcoming visits and review your consultation history.</p>
        </div>
        <Link to="/doctors" className="btn btn-primary">
          Book new appointment
        </Link>
      </div>

      <div className="tabs">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`tab ${status === tab.value ? 'active' : ''}`}
            onClick={() => {
              setStatus(tab.value);
              setPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <Alert variant="error" title="Could not load appointments">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading appointments" />
      ) : appointments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="calendar"
            title="No appointments found"
            message={status ? 'Nothing matches this filter.' : 'Book your first consultation to get started.'}
            action={
              <Link to="/doctors" className="btn btn-primary btn-sm">
                Find a doctor
              </Link>
            }
          />
        </div>
      ) : (
        <div className="card">
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              perspective="PATIENT"
              actions={
                ['PENDING', 'CONFIRMED'].includes(appointment.status) && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={busyId === appointment.id}
                    onClick={() => cancel(appointment)}
                  >
                    {busyId === appointment.id ? 'Cancelling…' : 'Cancel'}
                  </button>
                )
              }
            />
          ))}
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}
