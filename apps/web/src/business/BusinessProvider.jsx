import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api.js';
import { BusinessContext } from './BusinessContext.js';

/** Persist an admin's business choice per tab; identity changes clear this storage. */
export default function BusinessProvider({ user, children }) {
  const admin = user.role === 'platform_admin';
  const storageKey = `zartash.business.${user.id}`;
  const [selection, setSelection] = useState(() => {
    try {
      const id = admin ? sessionStorage.getItem(storageKey) || '' : '';
      return /^[a-f\d]{24}$/i.test(id) ? id : '';
    } catch {
      return '';
    }
  });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['organisations'],
    queryFn: async ({ signal }) =>
      (await api.get('/organisations', { signal })).data,
    enabled: admin,
  });
  const organisations = data?.organisations || [];
  const selectBusiness = useCallback(
    (id) => {
      const value = admin ? id : '';
      setSelection(value);
      try {
        if (value) sessionStorage.setItem(storageKey, value);
        else sessionStorage.removeItem(storageKey);
      } catch {
        /* Storage may be disabled; in-memory navigation still works. */
      }
    },
    [admin, storageKey],
  );
  useEffect(() => {
    if (
      data &&
      selection &&
      !data.organisations.some((company) => company._id === selection)
    ) {
      setSelection('');
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* Ignore unavailable storage. */
      }
    }
  }, [data, selection, storageKey]);
  // A loaded, invalid saved choice never becomes an API filter while its reset effect runs.
  const organisationId =
    admin &&
    (!data || organisations.some((company) => company._id === selection))
      ? selection
      : '';
  const businessName =
    organisations.find((company) => company._id === organisationId)?.name ||
    (organisationId ? 'Selected client' : 'All Clients');
  return (
    <BusinessContext.Provider
      value={{
        organisationId,
        businessName,
        organisations,
        isLoading: admin && isLoading,
        error,
        selectBusiness,
        refetch,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}
