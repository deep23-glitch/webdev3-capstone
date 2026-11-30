import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

const homeForRole = (role) => (role === 'ADMIN' ? '/admin' : role === 'DOCTOR' ? '/doctor' : '/patient');

/**
 * Client-side route guard.
 * This is a UX convenience only - every protected API endpoint is also
 * authorised on the server, which is where security actually lives.
 */
export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, user, booting } = useAuth();
  const location = useLocation();

  if (booting) return <Spinner label="Restoring your session" />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  return children;
}
