import { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import DoctorCard from '../components/DoctorCard';
import { Alert, EmptyState, Pagination, Spinner } from '../components/ui';

const SORT_OPTIONS = [
  { value: 'rating_desc', label: 'Top rated' },
  { value: 'experience_desc', label: 'Most experienced' },
  { value: 'fee_asc', label: 'Fee: low to high' },
  { value: 'fee_desc', label: 'Fee: high to low' },
  { value: 'name_asc', label: 'Name A–Z' },
];

const INITIAL_FILTERS = { q: '', specialization: '', maxFee: '', minRating: '', sort: 'rating_desc' };

export default function Doctors() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [applied, setApplied] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [doctors, setDoctors] = useState([]);
  const [meta, setMeta] = useState(null);
  const [specializations, setSpecializations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/doctors/specializations')
      .then(({ data }) => setSpecializations(data.data))
      .catch(() => setSpecializations([]));
  }, []);

  // Only the applied filters trigger a request, so typing does not spam the API.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ page: String(page), limit: '9' });
        Object.entries(applied).forEach(([key, value]) => {
          if (value !== '' && value !== undefined) params.set(key, value);
        });

        const { data } = await api.get(`/api/doctors?${params.toString()}`, { signal: controller.signal });
        if (!cancelled) {
          setDoctors(data.data);
          setMeta(data.meta);
        }
      } catch (err) {
        if (!cancelled && err.name !== 'CanceledError') setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [applied, page]);

  const activeFilterCount = useMemo(
    () => Object.entries(applied).filter(([key, value]) => key !== 'sort' && value !== '').length,
    [applied],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    setApplied(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    setApplied(INITIAL_FILTERS);
    setPage(1);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Find a doctor</h1>
          <p>{meta ? `${meta.total} verified doctor${meta.total === 1 ? '' : 's'} available` : 'Search verified specialists'}</p>
        </div>
      </div>

      <form className="card card-pad mb-2" onSubmit={handleSubmit}>
        <div className="filters">
          <div className="field" style={{ flex: 2 }}>
            <label htmlFor="q">Search</label>
            <input
              id="q"
              type="search"
              placeholder="Doctor name, speciality or clinic"
              value={filters.q}
              onChange={(event) => setFilters((prev) => ({ ...prev, q: event.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="specialization">Speciality</label>
            <select
              id="specialization"
              value={filters.specialization}
              onChange={(event) => setFilters((prev) => ({ ...prev, specialization: event.target.value }))}
            >
              <option value="">All specialities</option>
              {specializations.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="maxFee">Max fee (₹)</label>
            <input
              id="maxFee"
              type="number"
              min="0"
              placeholder="Any"
              value={filters.maxFee}
              onChange={(event) => setFilters((prev) => ({ ...prev, maxFee: event.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="minRating">Min rating</label>
            <select
              id="minRating"
              value={filters.minRating}
              onChange={(event) => setFilters((prev) => ({ ...prev, minRating: event.target.value }))}
            >
              <option value="">Any</option>
              <option value="4">4★ &amp; above</option>
              <option value="4.5">4.5★ &amp; above</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="sort">Sort by</label>
            <select
              id="sort"
              value={filters.sort}
              onChange={(event) => {
                // Sorting feels instant, so it applies immediately.
                setFilters((prev) => ({ ...prev, sort: event.target.value }));
                setApplied((prev) => ({ ...prev, sort: event.target.value }));
                setPage(1);
              }}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            Apply filters
          </button>
          {activeFilterCount > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
              Clear {activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </form>

      {error && <Alert variant="error" title="Could not load doctors">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading doctors" />
      ) : doctors.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="search"
            title="No doctors match your filters"
            message="Try a different speciality, a higher maximum fee or clear the filters."
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={handleReset}>
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            {doctors.map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} />
            ))}
          </div>
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
