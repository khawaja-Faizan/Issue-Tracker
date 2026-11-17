import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';

/** Limit role-specific screens; matching API permissions are enforced separately. */
export default function RoleRoute({ allowedRoles }) {
  const { user } = useAuth();
  return user && allowedRoles.includes(user.role) ? (
    <Outlet />
  ) : (
    <Navigate to="/tickets" replace />
  );
}
