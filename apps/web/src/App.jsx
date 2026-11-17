import AuthProvider from './auth/AuthProvider.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

/** Share one session across the route tree; individual pages do not own authentication. */
export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
