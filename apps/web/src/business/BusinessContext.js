import { createContext } from 'react';
export const BusinessContext = createContext({
  organisationId: '',
  businessName: 'All Clients',
  organisations: [],
  isLoading: false,
  error: null,
  selectBusiness: () => {},
  refetch: () => {},
});
