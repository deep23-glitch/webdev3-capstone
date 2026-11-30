import { useEffect } from 'react';
import { humanizeStatus, initials, resolveAssetUrl, statusClass } from '../utils/format';


/**
 * Inline SVG icon set.
 * Emoji glyphs render as empty boxes on systems without an emoji font
 * (some Linux servers and headless browsers), so real SVG paths are used
 * for anything structural in the UI.
 */
const ICON_PATHS = {
  stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M4 3h4M12 3h4M10 17v2a4 4 0 0 0 8 0v-1M18 12a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  users: 'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 20v-1a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11',
  rupee: 'M6 4h11M6 9h11M15 4c0 5-4 5-9 5l8 9',
  check: 'M20 6 9 17l-5-5',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35',
  chat: 'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.5-.9L3 21l1.9-4.4A8.4 8.4 0 0 1 3.6 11 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z',
  folder: 'M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z',
  pill: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7l-6 6ZM7 11l6 6',
  coffee: 'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8ZM17 9h2a3 3 0 0 1 0 6h-2M6 3v2M10 3v2M14 3v2',
  clipboard: 'M9 4h6v3H9V4ZM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12h6M9 16h4',
  inbox: 'M4 13h4l2 3h4l2-3h4M4 13 6.5 5h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5Z',
  plus: 'M12 5v14M5 12h14',
};

export const Icon = ({ name = 'inbox', size = 18, strokeWidth = 1.9 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d={ICON_PATHS[name] || ICON_PATHS.inbox} />
  </svg>
);

/** Small, reusable presentation primitives shared by every page. */

export const Spinner = ({ small = false, label = 'Loading' }) => (
  <div className={small ? 'spinner spinner-sm' : 'spinner'} role="status" aria-label={label} />
);

export const EmptyState = ({ icon = 'inbox', title, message, action }) => (
  <div className="empty-state">
    <div className="empty-state-icon" aria-hidden="true">
      <Icon name={icon} size={30} strokeWidth={1.6} />
    </div>
    <h3>{title}</h3>
    {message && <p>{message}</p>}
    {action}
  </div>
);

export const StatusBadge = ({ status }) => (
  <span className={`badge ${statusClass(status)}`}>{humanizeStatus(status)}</span>
);

export const StarRating = ({ rating = 0, count, showCount = true }) => {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className="rating-line">
      <span className="stars" aria-label={`${Number(rating).toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={star <= rounded ? '' : 'empty'} aria-hidden="true">
            ★
          </span>
        ))}
      </span>
      <strong style={{ color: 'var(--ink)' }}>{Number(rating || 0).toFixed(1)}</strong>
      {showCount && <span>({count ?? 0})</span>}
    </span>
  );
};

export const Avatar = ({ src, name, size = '' }) => {
  const url = resolveAssetUrl(src);
  const className = `avatar ${size === 'lg' ? 'avatar-lg' : size === 'sm' ? 'avatar-sm' : ''}`;

  if (url) return <img className={className} src={url} alt={name || 'Profile photo'} loading="lazy" />;
  return (
    <div className={className} aria-hidden="true">
      {initials(name) || '?'}
    </div>
  );
};

export const StatCard = ({ label, value, hint, icon }) => (
  <div className="card stat-card">
    {icon && (
      <div className="stat-icon" aria-hidden="true">
        <Icon name={icon} />
      </div>
    )}
    <span className="stat-label">{label}</span>
    <span className="stat-value">{value}</span>
    {hint && <span className="stat-hint">{hint}</span>}
  </div>
);

export const BarChart = ({ data = [], valueKey = 'appointments', labelKey = 'date', labelFormatter }) => {
  const formatLabel = (raw) => {
    if (labelFormatter) return labelFormatter(raw);
    const parsed = new Date(raw);
    // Status names such as "PENDING" are not dates - show them verbatim.
    return Number.isNaN(parsed.getTime())
      ? String(raw)
      : parsed.toLocaleDateString('en-IN', { weekday: 'short' });
  };

  const max = Math.max(1, ...data.map((point) => Number(point[valueKey]) || 0));

  return (
    <div className="bar-chart" role="img" aria-label="Appointments over the last 7 days">
      {data.map((point) => {
        const value = Number(point[valueKey]) || 0;
        const height = Math.max(3, Math.round((value / max) * 100));
        return (
          <div className="bar-col" key={point[labelKey]}>
            <span className="bar-value">{value}</span>
            <div className="bar" style={{ height: `${height}%` }} title={`${value} appointments`} />
            <span className="bar-label">{formatLabel(point[labelKey])}</span>
          </div>
        );
      })}
    </div>
  );
};

export const Pagination = ({ meta, onPageChange }) => {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="pagination">
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onPageChange(meta.page - 1)}
        disabled={!meta.hasPrevPage}
      >
        Previous
      </button>
      <span>
        Page {meta.page} of {meta.totalPages} · {meta.total} total
      </span>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onPageChange(meta.page + 1)}
        disabled={!meta.hasNextPage}
      >
        Next
      </button>
    </div>
  );
};

/**
 * Form field wrapper: keeps label/error markup identical on every form
 * so validation messages appear in the same place everywhere.
 */
export const Field = ({ label, htmlFor, error, hint, span, children }) => (
  <div className={`field ${span ? 'span-2' : ''}`}>
    {label && <label htmlFor={htmlFor}>{label}</label>}
    {children}
    {hint && !error && <span className="hint">{hint}</span>}
    {error && <span className="error">{error}</span>}
  </div>
);

export const Modal = ({ open, title, children, onClose, actions }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
};

export const Alert = ({ variant = 'info', title, children }) => (
  <div className={`alert alert-${variant}`} role={variant === 'error' ? 'alert' : undefined}>
    <div>
      {title && <strong>{title}</strong>}
      {children}
    </div>
  </div>
);
