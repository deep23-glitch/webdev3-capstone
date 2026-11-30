import { useRef, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Avatar, Field, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';

export default function DoctorProfile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const profile = user?.doctorProfile;

  const [form, setForm] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    specialization: profile?.specialization ?? '',
    qualification: profile?.qualification ?? '',
    experienceYears: profile?.experienceYears ?? 0,
    consultationFee: profile?.consultationFee ?? 0,
    clinicName: profile?.clinicName ?? '',
    clinicAddress: profile?.clinicAddress ?? '',
    bio: profile?.bio ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await Promise.all([
        api.put('/api/auth/profile', { name: form.name.trim(), ...(form.phone.trim() && { phone: form.phone.trim() }) }),
        api.put('/api/doctors/me', {
          specialization: form.specialization,
          qualification: form.qualification,
          experienceYears: Number(form.experienceYears),
          consultationFee: Number(form.consultationFee),
          clinicName: form.clinicName || undefined,
          clinicAddress: form.clinicAddress || undefined,
          bio: form.bio || undefined,
        }),
      ]);
      await refreshUser();
      toast.success('Profile updated');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const body = new FormData();
    body.append('avatar', file);

    setUploading(true);
    try {
      await api.post('/api/auth/avatar', body);
      await refreshUser();
      toast.success('Photo updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My professional profile</h1>
          <p>This information is shown to patients in the public directory.</p>
        </div>
        <span className={`badge ${profile?.isVerified ? 'badge-success' : 'badge-warn'}`}>
          {profile?.isVerified ? 'Verified' : 'Pending verification'}
        </span>
      </div>

      {!profile?.isVerified && (
        <Alert variant="warn" title="Your profile is not public yet">
          An administrator reviews new doctor profiles. Once approved you will appear in search results and patients can
          book your slots.
        </Alert>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <section className="card">
          <div className="card-head">
            <h3>Profile details</h3>
          </div>
          <div className="card-body">
            {error && <Alert variant="error">{error}</Alert>}
            <form onSubmit={save} className="form-grid">
              <Field label="Full name" htmlFor="name">
                <input id="name" required value={form.name} onChange={update('name')} />
              </Field>
              <Field label="Phone" htmlFor="phone">
                <input id="phone" value={form.phone} onChange={update('phone')} />
              </Field>
              <Field label="Speciality" htmlFor="specialization">
                <input id="specialization" required value={form.specialization} onChange={update('specialization')} />
              </Field>
              <Field label="Qualification" htmlFor="qualification">
                <input id="qualification" required value={form.qualification} onChange={update('qualification')} />
              </Field>
              <Field label="Years of experience" htmlFor="experienceYears">
                <input id="experienceYears" type="number" min="0" max="60" value={form.experienceYears} onChange={update('experienceYears')} />
              </Field>
              <Field label="Consultation fee (₹)" htmlFor="consultationFee">
                <input id="consultationFee" type="number" min="0" required value={form.consultationFee} onChange={update('consultationFee')} />
              </Field>
              <Field label="Clinic name" htmlFor="clinicName">
                <input id="clinicName" value={form.clinicName} onChange={update('clinicName')} />
              </Field>
              <Field label="Clinic address" htmlFor="clinicAddress">
                <input id="clinicAddress" value={form.clinicAddress} onChange={update('clinicAddress')} />
              </Field>
              <Field label="Bio" htmlFor="bio" span>
                <textarea id="bio" rows={4} maxLength={1000} value={form.bio} onChange={update('bio')} />
              </Field>
              <div className="field span-2">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Spinner small /> : null}
                  {saving ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="card card-pad" style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
              <Avatar src={user?.avatarUrl} name={user?.name} size="lg" />
            </div>
            <div className="strong">{user?.name}</div>
            <div className="small muted">{profile?.specialization}</div>
            <input
              ref={fileRef}
              id="doctor-avatar"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={uploadAvatar}
              style={{ display: 'none' }}
            />
            <label htmlFor="doctor-avatar" className="btn btn-outline btn-sm mt-2" style={{ cursor: 'pointer' }}>
              {uploading ? 'Uploading…' : 'Change photo'}
            </label>
          </section>

          <section className="card card-pad">
            <h3>At a glance</h3>
            <div className="info-grid">
              <div className="info-item">
                <div className="label">Rating</div>
                <div className="value">{(profile?.ratingAvg ?? 0).toFixed(1)} / 5</div>
              </div>
              <div className="info-item">
                <div className="label">Reviews</div>
                <div className="value">{profile?.ratingCount ?? 0}</div>
              </div>
              <div className="info-item">
                <div className="label">Fee</div>
                <div className="value">{formatCurrency(profile?.consultationFee ?? 0)}</div>
              </div>
              <div className="info-item">
                <div className="label">E-mail</div>
                <div className="value small">{user?.email}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
