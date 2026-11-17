import { useContext } from 'react';
import { AuthContext } from './AuthContext.js';

/** Access the authenticated session shared by route guards and portal pages. */
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}
