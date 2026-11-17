import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import BusinessProvider from '../business/BusinessProvider.jsx';
import Shell from '../components/Shell.jsx';

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => {
    if (await logout()) navigate('/login', { replace: true });
  };
  return (
    <BusinessProvider key={user.id} user={user}>
      <Shell user={user} onLogout={handleLogout}>
        <Outlet />
      </Shell>
    </BusinessProvider>
  );
}
