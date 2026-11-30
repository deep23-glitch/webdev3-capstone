import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/format';
import { Avatar, StarRating } from './ui';

export default function DoctorCard({ doctor }) {
  return (
    <article className="card doctor-card">
      <div className="doctor-card-top">
        <Avatar src={doctor.avatarUrl} name={doctor.name} />
        <div style={{ minWidth: 0 }}>
          <h3>{doctor.name}</h3>
          <div className="doctor-spec">{doctor.specialization}</div>
          <div className="mt-1">
            <StarRating rating={doctor.ratingAvg} count={doctor.ratingCount} />
          </div>
        </div>
      </div>

      <div className="doctor-meta">
        <span>{doctor.experienceYears} yrs experience</span>
        <span>·</span>
        <span>{doctor.qualification}</span>
      </div>

      {doctor.bio && <p className="doctor-bio">{doctor.bio}</p>}

      <div className="doctor-card-foot">
        <div>
          <div className="fee">
            {formatCurrency(doctor.consultationFee)} <span>/ visit</span>
          </div>
          {doctor.clinicName && <small>{doctor.clinicName}</small>}
        </div>
        <Link to={`/doctors/${doctor.id}`} className="btn btn-primary btn-sm">
          View &amp; book
        </Link>
      </div>
    </article>
  );
}
