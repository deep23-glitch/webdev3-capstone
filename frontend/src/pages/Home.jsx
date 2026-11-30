import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import DoctorCard from '../components/DoctorCard';
import { EmptyState, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/format';

const HOW_IT_WORKS = [
  {
    step: '1',
    title: 'Find the right doctor',
    text: 'Search verified specialists by name, department, fee or rating. Every profile shows real patient reviews.',
  },
  {
    step: '2',
    title: 'Pick a slot that suits you',
    text: 'Doctors publish their consultation slots. Book the one that fits your day — no phone calls, no waiting lists.',
  },
  {
    step: '3',
    title: 'Walk in with a digital prescription',
    text: 'After your visit the doctor records the diagnosis and medicines, so your prescription is always in your account.',
  },
];

export default function Home() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const { data } = await api.get('/api/doctors?sort=rating_desc&limit=3');
        if (!cancelled) setDoctors(data.data);
      } catch {
        if (!cancelled) setDoctors([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : user?.role === 'DOCTOR' ? '/doctor' : '/patient';

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-inner">
            <span className="hero-badge">★ Trusted by patients across Delhi NCR</span>
            <h1>Book a doctor&apos;s time, not a place in the queue.</h1>
            <p>
              MediSlot connects patients with verified doctors, lets them reserve a consultation slot online, and keeps
              every diagnosis and prescription in one secure place.
            </p>
            <div className="hero-actions">
              <Link to="/doctors" className="btn btn-primary">
                Find a doctor
              </Link>
              {isAuthenticated ? (
                <Link to={dashboardPath} className="btn btn-outline">
                  Go to my dashboard
                </Link>
              ) : (
                <Link to="/register" className="btn btn-outline">
                  Create a patient account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: '1.75rem' }}>
        <div className="grid grid-3">
          {[
            { value: 'No double bookings', label: 'Slots are claimed atomically' },
            { value: 'Verified doctors', label: 'Approved by our admin team' },
            { value: 'Digital records', label: 'Prescriptions available anytime' },
          ].map((item) => (
            <div key={item.value} className="card card-pad">
              <div className="strong">{item.value}</div>
              <small>{item.label}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="row-between mb-2">
          <div>
            <h2>How MediSlot works</h2>
            <p className="muted">Three steps from symptom to prescription.</p>
          </div>
        </div>
        <div className="grid grid-3">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="card card-pad">
              <div className="stat-icon" aria-hidden="true">
                {item.step}
              </div>
              <h3>{item.title}</h3>
              <p className="small muted" style={{ margin: 0 }}>
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="row-between mb-2">
          <div>
            <h2>Top rated doctors</h2>
            <p className="muted">Rated by patients after completed consultations.</p>
          </div>
          <Link to="/doctors" className="btn btn-outline btn-sm">
            View all doctors
          </Link>
        </div>

        {loading ? (
          <Spinner label="Loading doctors" />
        ) : doctors.length === 0 ? (
          <EmptyState
            icon="stethoscope"
            title="No doctors published yet"
            message="Seed the database or ask an administrator to verify a doctor profile."
          />
        ) : (
          <div className="grid grid-3">
            {doctors.map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="card card-pad" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ marginBottom: '0.2rem' }}>Are you a doctor?</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Publish your consultation slots, manage appointments and issue digital prescriptions. Consultations from{' '}
              {formatCurrency(500)}.
            </p>
          </div>
          <Link to="/register?role=DOCTOR" className="btn btn-primary">
            Join as a doctor
          </Link>
        </div>
      </section>
    </>
  );
}
