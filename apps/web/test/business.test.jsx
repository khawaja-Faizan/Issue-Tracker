import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import BusinessProvider from '../src/business/BusinessProvider.jsx';
import { useBusiness, scopedPath } from '../src/business/useBusiness.js';
import { useApi } from '../src/components/shared.jsx';
import { replaceSession } from '../src/session.js';
import { api } from '../src/api.js';
vi.mock('../src/api.js', () => ({
  api: { get: vi.fn() },
  messageOf: (error) => error.message,
}));
const companyA = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const companyB = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const admin = { id: 'admin', role: 'platform_admin' };
function Probe() {
  const { organisationId, selectBusiness } = useBusiness();
  const { data, isLoading } = useApi(
    ['dashboard', organisationId],
    scopedPath('/dashboard', organisationId),
  );
  return (
    <>
      <button onClick={() => selectBusiness(companyA)}>Choose A</button>
      <button onClick={() => selectBusiness(companyB)}>Choose B</button>
      <button onClick={() => selectBusiness('')}>All businesses</button>
      <output data-testid="context">{organisationId || 'all'}</output>
      <output data-testid="count">{isLoading ? 'Loading' : data?.total}</output>
    </>
  );
}
function mount(user = admin) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 15000 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <BusinessProvider user={user}>
        <Probe />
      </BusinessProvider>
    </QueryClientProvider>,
  );
  return { client, ...result };
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  api.get.mockImplementation(async (path) => {
    if (path === '/organisations')
      return {
        data: {
          organisations: [
            { _id: companyA, name: 'Company A' },
            { _id: companyB, name: 'Company B' },
          ],
        },
      };
    return {
      data: {
        total: path.includes(companyA) ? 3 : path.includes(companyB) ? 7 : 10,
      },
    };
  });
});
describe('admin business context', () => {
  it('defaults to all businesses, persists a selected company and scopes requests', async () => {
    mount();
    expect(await screen.findByText('10')).toBeTruthy();
    fireEvent.click(screen.getByText('Choose A'));
    expect(await screen.findByText('3')).toBeTruthy();
    expect(sessionStorage.getItem('zartash.business.admin')).toBe(companyA);
    expect(api.get).toHaveBeenCalledWith(
      `/dashboard?organisationId=${companyA}`,
      expect.any(Object),
    );
    fireEvent.click(screen.getByText('All businesses'));
    await waitFor(() =>
      expect(screen.getByTestId('context').textContent).toBe('all'),
    );
    expect(sessionStorage.getItem('zartash.business.admin')).toBeNull();
  });
  it('does not display the previous business count during a switch', async () => {
    mount();
    await screen.findByText('10');
    fireEvent.click(screen.getByText('Choose A'));
    await screen.findByText('3');
    let resolve;
    const pending = new Promise((done) => {
      resolve = done;
    });
    api.get.mockImplementation((path) =>
      path.includes(companyB)
        ? pending
        : Promise.resolve({ data: { total: 3 } }),
    );
    fireEvent.click(screen.getByText('Choose B'));
    expect(screen.getByTestId('count').textContent).toBe('Loading');
    expect(screen.queryByText('3')).toBeNull();
    resolve({ data: { total: 7 } });
    expect(await screen.findByText('7')).toBeTruthy();
  });
  it('restores tab context across navigation/remounts and clears it on identity replacement', async () => {
    sessionStorage.setItem('zartash.business.admin', companyB);
    const { client } = mount();
    expect(await screen.findByText('7')).toBeTruthy();
    replaceSession(client, null);
    expect(sessionStorage.getItem('zartash.business.admin')).toBeNull();
  });
  it('never applies stored or selected admin context for a client user', async () => {
    sessionStorage.setItem('zartash.business.client', companyB);
    mount({ id: 'client', role: 'client_user' });
    await screen.findByText('10');
    fireEvent.click(screen.getByText('Choose B'));
    expect(screen.getByTestId('context').textContent).toBe('all');
    expect(
      api.get.mock.calls.every(
        ([path]) =>
          !path.includes('organisationId') && path !== '/organisations',
      ),
    ).toBe(true);
  });
});
