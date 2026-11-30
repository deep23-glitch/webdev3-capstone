import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';

const NavItem = ({ to, children, end }) => (
  <NavLink to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
    {children}
  </NavLink>
);

export default function Layout() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const homeForRole = user?.role === 'ADMIN' ? '/admin' : user?.role === 'DOCTOR' ? '/doctor' : '/patient';

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              +
            </span>
            MediSlot
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavItem to="/doctors">Find a doctor</NavItem>

            {!isAuthenticated && (
              <>
                <NavItem to="/login">Login</NavItem>
                <NavItem to="/register">Register</NavItem>
              </>
            )}

            {isAuthenticated && (
              <>
                <NavItem to={homeForRole}>Dashboard</NavItem>
                {user?.role === 'PATIENT' && <NavItem to="/patient/appointments">My appointments</NavItem>}
                {user?.role === 'PATIENT' && <NavItem to="/patient/prescriptions">Prescriptions</NavItem>}
                {user?.role === 'DOCTOR' && <NavItem to="/doctor/appointments">Appointments</NavItem>}
                {user?.role === 'DOCTOR' && <NavItem to="/doctor/slots">My slots</NavItem>}
                {user?.role === 'ADMIN' && <NavItem to="/admin/users">Users</NavItem>}
                {user?.role === 'ADMIN' && <NavItem to="/admin/doctors">Doctors</NavItem>}
              </>
            )}
          </nav>

          {isAuthenticated ? (
            <div className="nav-user">
              <Link to={user?.role === 'PATIENT' ? '/patient/profile' : user?.role === 'DOCTOR' ? '/doctor/profile' : '/admin'}>
                <Avatar src={user?.avatarUrl} name={user?.name} size="sm" />
              </Link>
              <div className="nav-user-info">
                <span className="nav-user-name">{user?.name}</span>
                <span className="nav-user-role">{user?.role}</span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <div className="nav-user">
              <Link to="/login" className="btn btn-primary btn-sm">
                Book an appointment
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="page">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} MediSlot · Web Development 3 Capstone Project</span>
          <div className="footer-links">
            <Link to="/doctors">Doctors</Link>
            {isAuthenticated ? (
              <Link to={homeForRole}>My dashboard</Link>
            ) : (
              <>
                <Link to="/login">Login</Link>
                <Link to="/register">Create account</Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
