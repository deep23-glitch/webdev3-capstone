import { useRef, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Avatar, Field, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function PatientProfile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ name: user?.name ?? '', phone: user?.phone ?? '' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [changing, setChanging] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put('/api/auth/profile', { name: form.name.trim(), ...(form.phone.trim() && { phone: form.phone.trim() }) });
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
      // Let the browser set the multipart boundary rather than forcing JSON headers.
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

  const changePassword = async (event) => {
    event.preventDefault();
    setChanging(true);
    setPasswordError('');
    try {
      await api.put('/api/auth/change-password', password);
      toast.success('Password changed');
      setPassword({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPasswordError(getErrorMessage(err));
    } finally {
      setChanging(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p>Manage your personal details and account security.</p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <section className="card">
          <div className="card-head">
            <h3>Personal information</h3>
          </div>
          <div className="card-body">
            <div className="row mb-2" style={{ gap: '1rem' }}>
              <Avatar src={user?.avatarUrl} name={user?.name} size="lg" />
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={uploadAvatar}
                  style={{ display: 'none' }}
                  id="avatar-input"
                />
                <label htmlFor="avatar-input" className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploading ? 'Uploading…' : 'Change photo'}
                </label>
                <p className="small muted" style={{ margin: '0.35rem 0 0' }}>
                  JPG, PNG or WEBP up to 2 MB.
                </p>
              </div>
            </div>

            {error && <Alert variant="error">{error}</Alert>}

            <form onSubmit={saveProfile} className="form-grid">
              <Field label="Full name" htmlFor="name">
                <input
                  id="name"
                  value={form.name}
                  required
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                />
              </Field>

              <Field label="Phone" htmlFor="phone">
                <input
                  id="phone"
                  value={form.phone}
                  placeholder="+91 98100 12345"
                  onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                />
              </Field>

              <Field label="E-mail" htmlFor="email" hint="E-mail cannot be changed.">
                <input id="email" value={user?.email ?? ''} disabled />
              </Field>

              <Field label="Role" htmlFor="role">
                <input id="role" value={user?.role ?? ''} disabled />
              </Field>

              <div className="field span-2">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Spinner small /> : null}
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Change password</h3>
          </div>
          <div className="card-body">
            {passwordError && <Alert variant="error">{passwordError}</Alert>}
            <form onSubmit={changePassword} className="form-grid single">
              <Field label="Current password" htmlFor="currentPassword">
                <input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password.currentPassword}
                  onChange={(event) => setPassword((prev) => ({ ...prev, currentPassword: event.target.value }))}
                />
              </Field>
              <Field label="New password" htmlFor="newPassword" hint="At least 8 characters.">
                <input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password.newPassword}
                  onChange={(event) => setPassword((prev) => ({ ...prev, newPassword: event.target.value }))}
                />
              </Field>
              <button type="submit" className="btn btn-outline" disabled={changing}>
                {changing ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}
