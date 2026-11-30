import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="card" style={{ maxWidth: 520, margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
      <div style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>404</div>
      <h1 style={{ fontSize: '1.35rem' }}>Page not found</h1>
      <p className="muted small">The page you are looking for does not exist or may have been moved.</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link to="/" className="btn btn-primary btn-sm">
          Back to home
        </Link>
        <Link to="/doctors" className="btn btn-outline btn-sm">
          Browse doctors
        </Link>
      </div>
    </div>
  );
}
