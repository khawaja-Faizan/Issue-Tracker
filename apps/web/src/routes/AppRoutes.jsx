import ClientBoard from '../pages/ClientBoard.jsx';
import Settings from '../pages/Settings.jsx';
import Register from '../pages/Register.jsx';
import ActivateAccount from '../pages/ActivateAccount.jsx';
import Companies from '../pages/Companies.jsx';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import PortalLayout from '../layouts/PortalLayout.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Tickets from '../pages/Tickets.jsx';
import NewTicket from '../pages/NewTicket.jsx';
import TicketDetail from '../pages/TicketDetail.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import RoleRoute from './RoleRoute.jsx';
import LoginRoute from './LoginRoute.jsx';

/** Central route tree, with shared authentication, role guards and layout. */
export default function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="/activate" element={<ActivateAccount />} />
      <Route path="/login" element={<LoginRoute />} />
      {/* All portal pages share the session guard and shell; /login remains public. */}
      <Route element={<ProtectedRoute />}>
        <Route element={<PortalLayout />}>
          <Route index element={<Dashboard user={user} />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="settings" element={<Settings />} />
          {/* Only clients create requests; the API independently enforces this rule. */}
          <Route element={<RoleRoute allowedRoles={['client_user']} />}>
            <Route path="tickets/new" element={<NewTicket />} />
          </Route>
          <Route element={<RoleRoute allowedRoles={['platform_admin']} />}>
            <Route path="companies" element={<Companies />} />
            <Route
              path="companies/:companyId/board"
              element={<ClientBoard />}
            />
          </Route>
          <Route path="tickets/:id" element={<TicketDetail user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
