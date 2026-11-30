import { useCallback, useEffect, useState } from 'react';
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
  { value: 'NO_SHOW', label: 'No show' },
];

export default function DoctorAppointments() {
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
      const { data } = await api.get(`/api/appointments/doctor?${params.toString()}`);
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

  const changeStatus = async (appointment, nextStatus) => {
    setBusyId(appointment.id);
    try {
      await api.patch(`/api/appointments/${appointment.id}/status`, { status: nextStatus });
      toast.success(`Appointment ${nextStatus.toLowerCase()}`);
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
          <h1>Appointments</h1>
          <p>Confirm requests, complete consultations and manage cancellations.</p>
        </div>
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
          <EmptyState icon="clipboard" title="No appointments in this view" message="Try another filter." />
        </div>
      ) : (
        <div className="card">
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              perspective="DOCTOR"
              actions={
                <>
                  {appointment.status === 'PENDING' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === appointment.id}
                      onClick={() => changeStatus(appointment, 'CONFIRMED')}
                    >
                      Confirm
                    </button>
                  )}
                  {appointment.status === 'CONFIRMED' && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      disabled={busyId === appointment.id}
                      onClick={() => changeStatus(appointment, 'COMPLETED')}
                    >
                      Complete
                    </button>
                  )}
                  {['PENDING', 'CONFIRMED'].includes(appointment.status) && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyId === appointment.id}
                      onClick={() => changeStatus(appointment, 'CANCELLED')}
                    >
                      Cancel
                    </button>
                  )}
                </>
              }
            />
          ))}
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}
