import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, EmptyState, Field, Spinner, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { dateKey, dayLabel, formatTime } from '../../utils/format';

const todayISO = () => new Date().toISOString().slice(0, 10);
const plusDaysISO = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

export default function DoctorSlots() {
  const { user } = useAuth();
  const toast = useToast();

  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [single, setSingle] = useState({ date: plusDaysISO(1), time: '10:00', durationMin: '30' });
  const [bulk, setBulk] = useState({
    startDate: plusDaysISO(1),
    endDate: plusDaysISO(7),
    dailyStartTime: '10:00',
    dailyEndTime: '13:00',
    slotDurationMin: '30',
    skipWeekends: false,
  });
  const [generating, setGenerating] = useState(false);
  const [creatingSingle, setCreatingSingle] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/api/slots/mine');
      setSlots(data.data);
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

  const grouped = useMemo(() => {
    const map = new Map();
    slots.forEach((slot) => {
      const key = dateKey(slot.startsAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(slot);
    });
    return [...map.entries()];
  }, [slots]);

  const createSingle = async (event) => {
    event.preventDefault();
    setFormError('');
    setCreatingSingle(true);
    try {
      const startsAt = new Date(`${single.date}T${single.time}:00`);
      await api.post('/api/slots', { startsAt: startsAt.toISOString(), durationMin: Number(single.durationMin) });
      toast.success('Slot created');
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setCreatingSingle(false);
    }
  };

  const generateBulk = async (event) => {
    event.preventDefault();
    setFormError('');
    setGenerating(true);
    try {
      const { data } = await api.post('/api/slots/bulk', {
        startDate: bulk.startDate,
        endDate: bulk.endDate,
        dailyStartTime: bulk.dailyStartTime,
        dailyEndTime: bulk.dailyEndTime,
        slotDurationMin: Number(bulk.slotDurationMin),
        skipWeekends: bulk.skipWeekends,
      });
      toast.success(`${data.data.created} slot(s) created, ${data.data.skipped} already existed`);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const slotAction = async (slot, action) => {
    setBusyId(slot.id);
    try {
      if (action === 'block') await api.patch(`/api/slots/${slot.id}/block`);
      if (action === 'unblock') await api.patch(`/api/slots/${slot.id}/unblock`);
      if (action === 'delete') {
        if (!window.confirm('Delete this slot?')) {
          setBusyId(null);
          return;
        }
        await api.delete(`/api/slots/${slot.id}`);
      }
      await load();
      toast.success(`Slot ${action === 'delete' ? 'deleted' : action + 'ed'}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const openSlots = slots.filter((slot) => slot.status === 'AVAILABLE').length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My consultation slots</h1>
          <p>
            {openSlots} open slot{openSlots === 1 ? '' : 's'} · patients can only book slots you publish here.
          </p>
        </div>
      </div>

      {user?.doctorProfile?.isVerified === false && (
        <Alert variant="warn" title="Verification pending">
          You can prepare your schedule now. Patients will be able to book once an administrator verifies your profile.
        </Alert>
      )}

      {error && <Alert variant="error" title="Could not load slots">{error}</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}

      <div className="grid grid-2 section">
        <section className="card">
          <div className="card-head">
            <h3>Generate a schedule</h3>
          </div>
          <form className="card-body" onSubmit={generateBulk}>
            <div className="form-grid">
              <Field label="From date" htmlFor="startDate">
                <input
                  id="startDate"
                  type="date"
                  min={todayISO()}
                  required
                  value={bulk.startDate}
                  onChange={(event) => setBulk((prev) => ({ ...prev, startDate: event.target.value }))}
                />
              </Field>
              <Field label="To date" htmlFor="endDate">
                <input
                  id="endDate"
                  type="date"
                  min={bulk.startDate}
                  required
                  value={bulk.endDate}
                  onChange={(event) => setBulk((prev) => ({ ...prev, endDate: event.target.value }))}
                />
              </Field>
              <Field label="Daily start" htmlFor="dailyStartTime">
                <input
                  id="dailyStartTime"
                  type="time"
                  required
                  value={bulk.dailyStartTime}
                  onChange={(event) => setBulk((prev) => ({ ...prev, dailyStartTime: event.target.value }))}
                />
              </Field>
              <Field label="Daily end" htmlFor="dailyEndTime">
                <input
                  id="dailyEndTime"
                  type="time"
                  required
                  value={bulk.dailyEndTime}
                  onChange={(event) => setBulk((prev) => ({ ...prev, dailyEndTime: event.target.value }))}
                />
              </Field>
              <Field label="Slot length (minutes)" htmlFor="slotDurationMin">
                <input
                  id="slotDurationMin"
                  type="number"
                  min="10"
                  max="240"
                  step="5"
                  required
                  value={bulk.slotDurationMin}
                  onChange={(event) => setBulk((prev) => ({ ...prev, slotDurationMin: event.target.value }))}
                />
              </Field>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={bulk.skipWeekends}
                    onChange={(event) => setBulk((prev) => ({ ...prev, skipWeekends: event.target.checked }))}
                  />
                  Skip weekends
                </label>
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={generating}>
                {generating ? <Spinner small /> : null}
                {generating ? 'Generating…' : 'Generate slots'}
              </button>
            </div>
            <p className="small muted" style={{ margin: '0.75rem 0 0' }}>
              Re-running is safe: slots that already exist at the same time are skipped.
            </p>
          </form>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Add a single slot</h3>
          </div>
          <form className="card-body" onSubmit={createSingle}>
            <div className="form-grid">
              <Field label="Date" htmlFor="slotDate">
                <input
                  id="slotDate"
                  type="date"
                  min={todayISO()}
                  required
                  value={single.date}
                  onChange={(event) => setSingle((prev) => ({ ...prev, date: event.target.value }))}
                />
              </Field>
              <Field label="Start time" htmlFor="slotTime">
                <input
                  id="slotTime"
                  type="time"
                  required
                  value={single.time}
                  onChange={(event) => setSingle((prev) => ({ ...prev, time: event.target.value }))}
                />
              </Field>
              <Field label="Duration (minutes)" htmlFor="singleDuration" span>
                <input
                  id="singleDuration"
                  type="number"
                  min="10"
                  max="240"
                  step="5"
                  required
                  value={single.durationMin}
                  onChange={(event) => setSingle((prev) => ({ ...prev, durationMin: event.target.value }))}
                />
              </Field>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-outline" disabled={creatingSingle}>
                {creatingSingle ? 'Creating…' : 'Add slot'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h3>Published slots</h3>
          <small>{slots.length} upcoming</small>
        </div>
        {loading ? (
          <Spinner label="Loading slots" />
        ) : slots.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="No slots yet"
            message="Generate a weekly schedule above to start receiving bookings."
          />
        ) : (
          <div className="card-body">
            {grouped.map(([key, daySlots]) => (
              <div key={key} className="mb-2">
                <div className="slot-date-label">
                  {dayLabel(daySlots[0].startsAt)}{' '}
                  <small>
                    ·{' '}
                    {new Date(daySlots[0].startsAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </small>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Status</th>
                        <th>Patient</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {daySlots.map((slot) => (
                        <tr key={slot.id}>
                          <td className="strong">{formatTime(slot.startsAt)}</td>
                          <td>
                            <StatusBadge status={slot.status} />
                          </td>
                          <td className="small">{slot.appointment?.patientName ?? '—'}</td>
                          <td>
                            <div className="list-row-actions">
                              {slot.status === 'AVAILABLE' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    disabled={busyId === slot.id}
                                    onClick={() => slotAction(slot, 'block')}
                                  >
                                    Block
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    disabled={busyId === slot.id}
                                    onClick={() => slotAction(slot, 'delete')}
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                              {slot.status === 'BLOCKED' && (
                                <button
                                  type="button"
                                  className="btn btn-success btn-sm"
                                  disabled={busyId === slot.id}
                                  onClick={() => slotAction(slot, 'unblock')}
                                >
                                  Reopen
                                </button>
                              )}
                              {slot.status === 'BOOKED' && <small className="muted">Booked</small>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
