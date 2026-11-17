import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { Loading, Failure } from '../components/shared.jsx';

/** Gate portal routes; server authorization remains the tenant security boundary. */
export default function ProtectedRoute() {
  const { user, isLoading, error } = useAuth();
  const location = useLocation();
  // Wait for the session lookup before deciding whether the visitor is signed in.
  if (isLoading) return <Loading />;
  if (error) return <Failure error={error} />;
  // Preserve the full requested location so login can restore this deep link.
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
