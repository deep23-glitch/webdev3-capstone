import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Doctors from './pages/Doctors';
import DoctorDetail from './pages/DoctorDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import AppointmentDetail from './pages/AppointmentDetail';

import PatientDashboard from './pages/patient/PatientDashboard';
import MyAppointments from './pages/patient/MyAppointments';
import MyPrescriptions from './pages/patient/MyPrescriptions';
import PatientProfile from './pages/patient/PatientProfile';

import DoctorDashboard from './pages/doctor/DoctorDashboard';
import DoctorAppointments from './pages/doctor/DoctorAppointments';
import DoctorSlots from './pages/doctor/DoctorSlots';
import DoctorProfile from './pages/doctor/DoctorProfile';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminDoctors from './pages/admin/AdminDoctors';

const PatientOnly = ({ children }) => <ProtectedRoute roles={['PATIENT']}>{children}</ProtectedRoute>;
const DoctorOnly = ({ children }) => <ProtectedRoute roles={['DOCTOR']}>{children}</ProtectedRoute>;
const AdminOnly = ({ children }) => <ProtectedRoute roles={['ADMIN']}>{children}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* public */}
        <Route index element={<Home />} />
        <Route path="doctors" element={<Doctors />} />
        <Route path="doctors/:id" element={<DoctorDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        {/* shared (any logged-in actor, scoped server-side) */}
        <Route
          path="appointments/:id"
          element={
            <ProtectedRoute>
              <AppointmentDetail />
            </ProtectedRoute>
          }
        />

        {/* patient */}
        <Route
          path="patient"
          element={
            <PatientOnly>
              <PatientDashboard />
            </PatientOnly>
          }
        />
        <Route
          path="patient/appointments"
          element={
            <PatientOnly>
              <MyAppointments />
            </PatientOnly>
          }
        />
        <Route
          path="patient/prescriptions"
          element={
            <PatientOnly>
              <MyPrescriptions />
            </PatientOnly>
          }
        />
        <Route
          path="patient/profile"
          element={
            <PatientOnly>
              <PatientProfile />
            </PatientOnly>
          }
        />

        {/* doctor */}
        <Route
          path="doctor"
          element={
            <DoctorOnly>
              <DoctorDashboard />
            </DoctorOnly>
          }
        />
        <Route
          path="doctor/appointments"
          element={
            <DoctorOnly>
              <DoctorAppointments />
            </DoctorOnly>
          }
        />
        <Route
          path="doctor/slots"
          element={
            <DoctorOnly>
              <DoctorSlots />
            </DoctorOnly>
          }
        />
        <Route
          path="doctor/profile"
          element={
            <DoctorOnly>
              <DoctorProfile />
            </DoctorOnly>
          }
        />

        {/* admin */}
        <Route
          path="admin"
          element={
            <AdminOnly>
              <AdminDashboard />
            </AdminOnly>
          }
        />
        <Route
          path="admin/users"
          element={
            <AdminOnly>
              <AdminUsers />
            </AdminOnly>
          }
        />
        <Route
          path="admin/doctors"
          element={
            <AdminOnly>
              <AdminDoctors />
            </AdminOnly>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
