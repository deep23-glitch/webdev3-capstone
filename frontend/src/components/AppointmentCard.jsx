import { Link } from 'react-router-dom';
import { formatCurrency, formatDate, formatTime } from '../utils/format';
import { Avatar, StatusBadge } from './ui';

/**
 * Used on the patient and doctor dashboards.
 * `perspective` decides which party is shown as the counterpart.
 */
export default function AppointmentCard({ appointment, perspective = 'PATIENT', actions }) {
  const isPatientView = perspective === 'PATIENT';
  const counterpart = isPatientView ? appointment.doctor : appointment.patient;
  const counterpartName = counterpart?.name ?? 'Unknown';

  return (
    <div className="list-row">
      <Avatar src={counterpart?.avatarUrl} name={counterpartName} size="sm" />

      <div className="list-row-main">
        <p className="list-row-title">
          {counterpartName}
          {isPatientView && appointment.doctor?.specialization && (
            <span className="muted small"> · {appointment.doctor.specialization}</span>
          )}
        </p>
        <p className="list-row-sub">
          {appointment.slot ? `${formatDate(appointment.slot.startsAt)} · ${formatTime(appointment.slot.startsAt)}` : '—'}
          {isPatientView && appointment.doctor?.clinicName ? ` · ${appointment.doctor.clinicName}` : ''}
          {appointment.reason ? ` · “${appointment.reason}”` : ''}
        </p>
      </div>

      <div className="stack" style={{ alignItems: 'flex-end' }}>
        <StatusBadge status={appointment.status} />
        <small>{formatCurrency(appointment.fee)}</small>
      </div>

      <div className="list-row-actions">
        {actions}
        <Link to={`/appointments/${appointment.id}`} className="btn btn-outline btn-sm">
          Details
        </Link>
      </div>
    </div>
  );
}
