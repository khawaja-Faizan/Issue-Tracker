import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { Loading, Failure } from '../components/shared.jsx';
import Login from '../components/Login.jsx';

export default function LoginRoute() {
  const { user, isLoading, error, completeLogin } = useAuth();
  const location = useLocation();
  // ProtectedRoute supplies the original URL, including its query string and fragment.
  const from = location.state?.from;
  const destination = from
    ? { pathname: from.pathname, search: from.search, hash: from.hash }
    : '/';
  if (isLoading) return <Loading />;
  if (error) return <Failure error={error} />;
  // Use one declarative redirect so session updates cannot race a second navigation.
  if (user) return <Navigate to={destination} replace />;
  return (
    <Login onLogin={completeLogin} notice={location.state?.successMessage} />
  );
}
