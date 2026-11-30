import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client';
import { Alert, Field, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const homeForRole = (role) => (role === 'ADMIN' ? '/admin' : role === 'DOCTOR' ? '/doctor' : '/patient');

const DEMO_ACCOUNTS = [
  { role: 'Patient', email: 'rahul.patient@medislot.test', password: 'Patient@123' },
  { role: 'Doctor', email: 'ananya.rao@medislot.test', password: 'Doctor@123' },
  { role: 'Admin', email: 'admin@medislot.test', password: 'Admin@123' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(form.email.trim(), form.password);
      const redirectTo = location.state?.from;
      navigate(redirectTo && redirectTo !== '/login' ? redirectTo : homeForRole(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (account) => setForm({ email: account.email, password: account.password });

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Welcome back</h1>
        <p className="muted small">Sign in to manage your appointments.</p>

        {error && <Alert variant="error" title="Login failed">{error}</Alert>}

        <form onSubmit={handleSubmit} className="form-grid single" noValidate>
          <Field label="E-mail address" htmlFor="email">
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            />
          </Field>

          <Field label="Password" htmlFor="password">
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
            />
          </Field>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? <Spinner small /> : null}
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="small muted mt-2" style={{ marginBottom: 0, textAlign: 'center' }}>
          New to MediSlot? <Link to="/register">Create an account</Link>
        </p>

        <div className="demo-hint">
          <strong>Demo accounts</strong> (after running <code>npm run db:seed</code>)
          <div className="stack mt-1">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.role}
                type="button"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: 'space-between' }}
                onClick={() => fillDemo(account)}
              >
                <span>{account.role}</span>
                <span className="mono">{account.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
