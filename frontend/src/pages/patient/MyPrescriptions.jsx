import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import { Alert, EmptyState, Pagination, Spinner } from '../../components/ui';
import { formatDate, formatDateTime } from '../../utils/format';

export default function MyPrescriptions() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/api/prescriptions/my?page=${page}&limit=5`);
        if (cancelled) return;
        setPrescriptions(data.data);
        setMeta(data.meta);
        setError('');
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
  }, [page]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My prescriptions</h1>
          <p>Digital prescriptions issued by your doctors.</p>
        </div>
      </div>

      {error && <Alert variant="error" title="Could not load prescriptions">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading prescriptions" />
      ) : prescriptions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="pill"
            title="No prescriptions yet"
            message="After a completed consultation, your doctor's prescription will appear here."
            action={
              <Link to="/doctors" className="btn btn-primary btn-sm">
                Book a consultation
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {prescriptions.map((prescription) => {
            const { appointment } = prescription;
            return (
              <section className="card section" key={prescription.id}>
                <div className="card-head">
                  <div>
                    <h3>{appointment.doctor?.user?.name}</h3>
                    <small>
                      {appointment.doctor?.specialization} · {formatDate(appointment.slot?.startsAt)}
                    </small>
                  </div>
                  <Link to={`/appointments/${appointment.id}`} className="btn btn-outline btn-sm">
                    View appointment
                  </Link>
                </div>
                <div className="card-body">
                  <div className="mb-2">
                    <div className="label small strong">Diagnosis</div>
                    <p className="small" style={{ margin: '0.2rem 0 0' }}>
                      {prescription.diagnosis}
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
                        {prescription.medicines.map((medicine, index) => (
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

                  {prescription.advice && (
                    <p className="small mt-2" style={{ marginBottom: 0 }}>
                      <span className="strong">Advice: </span>
                      {prescription.advice}
                    </p>
                  )}
                  <p className="small muted mt-1" style={{ marginBottom: 0 }}>
                    Issued {formatDateTime(prescription.createdAt)}
                    {prescription.followUpDate && ` · Follow-up on ${formatDate(prescription.followUpDate)}`}
                  </p>
                </div>
              </section>
            );
          })}
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
