import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Avatar, EmptyState, Pagination, Spinner, StarRating } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/format';

const FILTERS = [
  { value: '', label: 'All doctors' },
  { value: 'false', label: 'Pending verification' },
  { value: 'true', label: 'Verified' },
];

export default function AdminDoctors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [verified, setVerified] = useState(searchParams.get('verified') ?? '');
  const [page, setPage] = useState(1);
  const [doctors, setDoctors] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (verified !== '') params.set('verified', verified);
      const { data } = await api.get(`/api/admin/doctors?${params.toString()}`);
      setDoctors(data.data);
      setMeta(data.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, verified]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleVerification = async (doctor) => {
    const nextState = !doctor.isVerified;
    setBusyId(doctor.id);
    try {
      await api.patch(`/api/admin/doctors/${doctor.id}/verify`, { isVerified: nextState });
      toast.success(nextState ? `${doctor.name} is now visible to patients` : `Verification revoked for ${doctor.name}`);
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
          <h1>Doctor approvals</h1>
          <p>Only verified doctors appear in the public directory and can be booked.</p>
        </div>
      </div>

      <div className="tabs">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`tab ${verified === filter.value ? 'active' : ''}`}
            onClick={() => {
              setVerified(filter.value);
              setPage(1);
              setSearchParams(filter.value ? { verified: filter.value } : {});
            }}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {error && <Alert variant="error" title="Could not load doctors">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading doctors" />
      ) : doctors.length === 0 ? (
        <div className="card">
          <EmptyState icon="stethoscope" title="No doctors in this view" message="Nothing to approve right now." />
        </div>
      ) : (
        <div className="grid grid-2">
          {doctors.map((doctor) => (
            <article className="card card-pad" key={doctor.id}>
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <Avatar src={doctor.avatarUrl} name={doctor.name} />
                  <div>
                    <div className="strong">{doctor.name}</div>
                    <div className="doctor-spec">{doctor.specialization}</div>
                    <small className="muted">{doctor.qualification}</small>
                  </div>
                </div>
                <span className={`badge ${doctor.isVerified ? 'badge-success' : 'badge-warn'}`}>
                  {doctor.isVerified ? 'Verified' : 'Pending'}
                </span>
              </div>

              <div className="doctor-meta" style={{ padding: '0.75rem 0' }}>
                <span>{formatCurrency(doctor.consultationFee)}</span>
                <span>·</span>
                <span>{doctor.experienceYears} yrs</span>
                <span>·</span>
                <StarRating rating={doctor.ratingAvg} count={doctor.ratingCount} />
              </div>

              {doctor.bio && (
                <p className="small muted" style={{ margin: '0 0 0.6rem' }}>
                  {doctor.bio}
                </p>
              )}

              <div className="small muted">
                {doctor.email}
                {doctor.clinicName && ` · ${doctor.clinicName}`}
              </div>
              <div className="small muted">Registered {formatDate(doctor.createdAt)}</div>

              <div className="form-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${doctor.isVerified ? 'btn-danger' : 'btn-primary'}`}
                  disabled={busyId === doctor.id}
                  onClick={() => toggleVerification(doctor)}
                >
                  {busyId === doctor.id ? 'Saving…' : doctor.isVerified ? 'Revoke verification' : 'Approve doctor'}
                </button>
                {doctor.isUserActive === false && <span className="badge badge-cancelled">Account disabled</span>}
              </div>
            </article>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />
    </>
  );
}
