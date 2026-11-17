import { useContext } from 'react';
import { BusinessContext } from './BusinessContext.js';
export function useBusiness() {
  return useContext(BusinessContext);
}

/** Include business context only for admin queries; the API still enforces user permissions. */
export function scopedPath(path, organisationId, filters = {}) {
  const params = new URLSearchParams();
  if (organisationId) params.set('organisationId', organisationId);
  for (const [key, value] of Object.entries(filters))
    if (value !== '' && value !== undefined && value !== null)
      params.set(key, String(value));
  return `${path}${params.size ? `?${params}` : ''}`;
}
