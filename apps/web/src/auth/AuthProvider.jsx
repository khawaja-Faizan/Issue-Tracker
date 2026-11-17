import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { api, messageOf } from '../api.js';
import { replaceSession } from '../session.js';
import { AuthContext } from './AuthContext.js';

/** Share session state while keeping redirects in the routing layer. */
export default function AuthProvider({ children }) {
  const qc = useQueryClient();
  const {
    data: user,
    isLoading,
    error,
  } = useQuery({
    // One shared identity request keeps layouts and route guards on the same session.
    queryKey: ['me'],
    queryFn: async ({ signal }) => {
      try {
        return (await api.get('/auth/me', { signal })).data.user;
      } catch (error) {
        // A missing session means signed out; network/server failures must remain visible.
        if (error.response?.status === 401) return null;
        throw error;
      }
    },
    retry: false,
  });
  useEffect(() => {
    // Clear all tenant data when the server rejects an expired/revoked session.
    const expire = () => {
      replaceSession(qc, null);
    };
    window.addEventListener('portal:session-expired', expire);
    return () => window.removeEventListener('portal:session-expired', expire);
  }, [qc]);

  // Replacing identity also removes the previous company's cached requests.
  const completeLogin = (user) => replaceSession(qc, user);
  const logout = async () => {
    try {
      await api.post('/auth/logout', {});
    } catch (error) {
      // An expired session is already signed out. Other failures must keep the UI
      // signed in, because the server may still accept the existing cookie.
      if (error.response?.status !== 401) {
        message.error(messageOf(error));
        return false;
      }
    }
    replaceSession(qc, null);
    return true;
  };
  return (
    <AuthContext.Provider
      value={{ user, isLoading, error, completeLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
