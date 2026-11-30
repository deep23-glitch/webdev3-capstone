import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client';
import { Alert, Field, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SPECIALIZATION_SUGGESTIONS = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'Psychiatry',
  'Dentistry',
  'ENT',
  'Ophthalmology',
];

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  phone: '',
  specialization: '',
  qualification: '',
  experienceYears: '',
  consultationFee: '',
  clinicName: '',
  clinicAddress: '',
  bio: '',
};

export default function Register() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { register } = useAuth();
  const toast = useToast();

  const [role, setRole] = useState(searchParams.get('role') === 'DOCTOR' ? 'DOCTOR' : 'PATIENT');
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});

    // Light client-side check; the API validates again with Zod and returns
    // field-level messages which we render under each input.
    if (form.password.length < 8) {
      setFieldErrors({ password: 'Password must be at least 8 characters' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        ...(form.phone.trim() && { phone: form.phone.trim() }),
        ...(role === 'DOCTOR' && {
          specialization: form.specialization.trim(),
          qualification: form.qualification.trim(),
          experienceYears: form.experienceYears ? Number(form.experienceYears) : 0,
          consultationFee: Number(form.consultationFee),
          ...(form.clinicName.trim() && { clinicName: form.clinicName.trim() }),
          ...(form.clinicAddress.trim() && { clinicAddress: form.clinicAddress.trim() }),
          ...(form.bio.trim() && { bio: form.bio.trim() }),
        }),
      };

      await register(payload);

      if (role === 'DOCTOR') {
        toast.success('Account created. An administrator must verify your profile.');
        navigate('/doctor', { replace: true });
      } else {
        toast.success('Welcome to MediSlot!');
        navigate('/patient', { replace: true });
      }
    } catch (err) {
      const details = err?.response?.data?.errors;
      if (Array.isArray(details)) {
        setFieldErrors(Object.fromEntries(details.map((item) => [item.field, item.message])));
      }
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrap" style={{ maxWidth: role === 'DOCTOR' ? 720 : 460 }}>
      <div className="card auth-card">
        <h1>Create your account</h1>
        <p className="muted small">Book consultations as a patient, or join as a doctor.</p>

        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={role === 'PATIENT'}
            className={`tab ${role === 'PATIENT' ? 'active' : ''}`}
            onClick={() => setRole('PATIENT')}
          >
            I am a patient
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'DOCTOR'}
            className={`tab ${role === 'DOCTOR' ? 'active' : ''}`}
            onClick={() => setRole('DOCTOR')}
          >
            I am a doctor
          </button>
        </div>

        {error && <Alert variant="error" title="Registration failed">{error}</Alert>}

        {role === 'DOCTOR' && (
          <Alert variant="info" title="Verification required">
            Doctor profiles are reviewed by an administrator before they appear in the public directory.
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
            <input id="name" required placeholder="Rahul Sharma" value={form.name} onChange={update('name')} />
          </Field>

          <Field label="E-mail address" htmlFor="email" error={fieldErrors.email}>
            <input id="email" type="email" required placeholder="you@example.com" value={form.email} onChange={update('email')} />
          </Field>

          <Field label="Password" htmlFor="password" error={fieldErrors.password} hint="At least 8 characters.">
            <input
              id="password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="••••••••"
              value={form.password}
              onChange={update('password')}
            />
          </Field>

          <Field label="Phone number" htmlFor="phone" error={fieldErrors.phone} hint="Optional but helps clinics reach you.">
            <input id="phone" type="tel" placeholder="+91 98100 12345" value={form.phone} onChange={update('phone')} />
          </Field>

          {role === 'DOCTOR' && (
            <>
              <Field label="Speciality" htmlFor="specialization" error={fieldErrors.specialization}>
                <input
                  id="specialization"
                  list="specialization-options"
                  required
                  placeholder="Cardiology"
                  value={form.specialization}
                  onChange={update('specialization')}
                />
                <datalist id="specialization-options">
                  {SPECIALIZATION_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </Field>

              <Field label="Qualification" htmlFor="qualification" error={fieldErrors.qualification}>
                <input
                  id="qualification"
                  required
                  placeholder="MBBS, MD (Cardiology)"
                  value={form.qualification}
                  onChange={update('qualification')}
                />
              </Field>

              <Field label="Years of experience" htmlFor="experienceYears" error={fieldErrors.experienceYears}>
                <input
                  id="experienceYears"
                  type="number"
                  min="0"
                  max="60"
                  placeholder="8"
                  value={form.experienceYears}
                  onChange={update('experienceYears')}
                />
              </Field>

              <Field label="Consultation fee (₹)" htmlFor="consultationFee" error={fieldErrors.consultationFee}>
                <input
                  id="consultationFee"
                  type="number"
                  min="0"
                  required
                  placeholder="600"
                  value={form.consultationFee}
                  onChange={update('consultationFee')}
                />
              </Field>

              <Field label="Clinic name" htmlFor="clinicName" error={fieldErrors.clinicName}>
                <input id="clinicName" placeholder="HeartCare Clinic" value={form.clinicName} onChange={update('clinicName')} />
              </Field>

              <Field label="Clinic address" htmlFor="clinicAddress" error={fieldErrors.clinicAddress}>
                <input
                  id="clinicAddress"
                  placeholder="Sector 18, Noida"
                  value={form.clinicAddress}
                  onChange={update('clinicAddress')}
                />
              </Field>

              <Field label="Short bio" htmlFor="bio" error={fieldErrors.bio} span>
                <textarea
                  id="bio"
                  maxLength={1000}
                  placeholder="Describe your expertise, the conditions you treat and your approach to care."
                  value={form.bio}
                  onChange={update('bio')}
                />
              </Field>
            </>
          )}

          <div className="field span-2">
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? <Spinner small /> : null}
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
          </div>
        </form>

        <p className="small muted mt-2" style={{ marginBottom: 0, textAlign: 'center' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
