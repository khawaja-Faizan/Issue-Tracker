import { ConfigProvider } from 'antd';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from '../src/App.jsx';
import Dashboard from '../src/pages/Dashboard.jsx';
import NewTicket from '../src/pages/NewTicket.jsx';
import { api } from '../src/api.js';
vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({ on: vi.fn(), off: vi.fn(), disconnect: vi.fn() })),
}));
vi.mock('../src/api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
  messageOf: (error) => error.response?.data?.error || error.message,
}));
const clientUser = {
  id: 'client-a',
  name: 'Client A',
  email: 'a@test.local',
  role: 'client_user',
};
const dashboard = {
  total: 0,
  byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
};
const testClients = [];
afterEach(() => {
  for (const client of testClients.splice(0)) client.clear();
});
function mount(element = <App />, path = '/') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 15000 },
      mutations: { retry: false },
    },
  });
  testClients.push(client);
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
      </QueryClientProvider>
    </ConfigProvider>,
  );
  return client;
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.removeItem('zartash.sidebar.closed');
  api.get.mockImplementation(async (path) => {
    if (path === '/auth/me') return { data: { user: clientUser } };
    if (path === '/dashboard') return { data: dashboard };
    if (path.startsWith('/tickets?'))
      return { data: { tickets: [], total: 0, pages: 0 } };
    if (path.startsWith('/notifications'))
      return { data: { notifications: [], unreadCount: 0, total: 0 } };
    if (path === '/organisations') return { data: { organisations: [] } };
    if (path === '/users/assignees') return { data: { users: [] } };
    throw new Error('Unexpected API path');
  });
});
describe('protected portal flows', () => {
  it('shows login for an anonymous direct ticket URL', async () => {
    api.get.mockRejectedValue({ response: { status: 401 } });
    mount(<App />, '/tickets/private-id');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(1);
  });
  it('shows a session lookup failure instead of a misleading login form', async () => {
    api.get.mockRejectedValue(new Error('API unavailable'));
    mount();
    expect(await screen.findByText('API unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });
  it('loads the client dashboard and clears tenant data on expiration', async () => {
    const client = mount();
    expect(
      await screen.findByRole('heading', { name: 'Your service overview' }),
    ).toBeTruthy();
    client.setQueryData(['ticket', 'private-id'], {
      description: 'Private tenant data',
    });
    api.get.mockRejectedValue({ response: { status: 401 } });
    act(() => window.dispatchEvent(new Event('portal:session-expired')));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(client.getQueryData(['ticket', 'private-id'])).toBeUndefined();
  });
  it('keeps the signed-in screen when logout fails on the server', async () => {
    api.post.mockRejectedValue(new Error('Logout failed'));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /Sign out/ }));
    expect(await screen.findByText('Logout failed')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Your service overview' }),
    ).toBeTruthy();
  });
  it('clears cached data after successful logout', async () => {
    api.post.mockImplementation(async () => {
      api.get.mockRejectedValue({ response: { status: 401 } });
      return { data: { ok: true } };
    });
    const client = mount();
    fireEvent.click(await screen.findByRole('button', { name: /Sign out/ }));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(client.getQueryData(['dashboard'])).toBeUndefined();
  });
  it('prevents admins from using the client ticket creation route', async () => {
    api.get.mockImplementation(async (path) =>
      path === '/auth/me'
        ? { data: { user: { ...clientUser, role: 'platform_admin' } } }
        : { data: { tickets: [], total: 0, pages: 0 } },
    );
    mount(<App />, '/tickets/new');
    expect(
      await screen.findByRole('heading', { name: 'Service requests' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Submit request' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: /\bClients\b/ })).toBeTruthy();
    expect(
      screen.queryByRole('menuitem', { name: /\bCompanies\b/ }),
    ).toBeNull();
    expect(
      screen.getByRole('combobox', { name: 'Client context' }),
    ).toBeTruthy();
  });
  it('surfaces recent-ticket failures on the dashboard', async () => {
    api.get.mockImplementation(async (path) => {
      if (path === '/dashboard') return { data: dashboard };
      throw new Error('Recent requests unavailable');
    });
    mount(<Dashboard user={clientUser} />);
    expect(await screen.findByText('Recent requests unavailable')).toBeTruthy();
  });
  it('invalidates all ticket summaries after request creation', async () => {
    api.post.mockResolvedValue({ data: { ticket: { _id: 'created-ticket' } } });
    const client = mount(<NewTicket />);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    fireEvent.change(screen.getByLabelText('Request title'), {
      target: { value: 'A new service request' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Full details for our service request' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/tickets', {
        title: 'A new service request',
        description: 'Full details for our service request',
        priority: 'medium',
      }),
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['recent'] }),
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['tickets'] });
  });
});

it('signs in and opens the client overview', async () => {
  api.get.mockRejectedValueOnce({ response: { status: 401 } });
  api.post.mockResolvedValue({ data: { user: clientUser } });
  mount();
  fireEvent.change(await screen.findByLabelText('Email address'), {
    target: { value: 'a@test.local' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'TestPassword123!' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(
    await screen.findByRole('heading', { name: 'Your service overview' }),
  ).toBeTruthy();
  expect(api.post).toHaveBeenCalledWith('/auth/login', {
    email: 'a@test.local',
    password: 'TestPassword123!',
  });
});
const detail = {
  ticket: {
    _id: 'detail-id',
    title: 'Access request',
    description: 'Please enable service access',
    status: 'open',
    priority: 'medium',
    createdAt: '2026-11-12T10:00:00Z',
    organisationId: { name: 'Company A' },
    createdBy: { name: 'Client A' },
  },
  activities: [
    {
      _id: 'activity-id',
      actorId: { name: 'Administrator' },
      type: 'comment',
      message: 'Customer update',
      createdAt: '2026-11-12T10:10:00Z',
      visibility: 'public',
    },
  ],
};
it('renders client ticket details and public history without admin controls', async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path) =>
    path === '/tickets/detail-id'
      ? Promise.resolve({ data: detail })
      : original(path),
  );
  mount(<App />, '/tickets/detail-id');
  expect(
    await screen.findByRole('heading', { name: 'Access request' }),
  ).toBeTruthy();
  expect(screen.getByText('Customer update')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add note' })).toBeNull();
  expect(screen.queryByText('Update status')).toBeNull();
});
it('lets admins submit a public note and refreshes ticket summaries', async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path) => {
    if (path === '/auth/me')
      return Promise.resolve({
        data: { user: { ...clientUser, role: 'platform_admin' } },
      });
    if (path === '/tickets/detail-id') return Promise.resolve({ data: detail });
    return original(path);
  });
  api.post.mockResolvedValue({ data: { activity: {} } });
  const client = mount(<App />, '/tickets/detail-id');
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  fireEvent.change(await screen.findByLabelText('Message'), {
    target: { value: 'We are investigating' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith('/tickets/detail-id/notes', {
      message: 'We are investigating',
      visibility: 'public',
    }),
  );
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['ticket', 'detail-id'],
    }),
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['recent'] });
});

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search + location.hash}
    </output>
  );
}
it('redirects anonymous deep links to the dedicated login route', async () => {
  api.get.mockRejectedValue({ response: { status: 401 } });
  mount(
    <>
      <App />
      <LocationProbe />
    </>,
    '/tickets/detail-id?tab=history#activity',
  );
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByTestId('location').textContent).toBe('/login');
});
it('returns to the requested ticket URL after signing in', async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path) =>
    path === '/tickets/detail-id'
      ? Promise.resolve({ data: detail })
      : original(path),
  );
  api.get.mockRejectedValueOnce({ response: { status: 401 } });
  api.post.mockResolvedValue({ data: { user: clientUser } });
  mount(
    <>
      <App />
      <LocationProbe />
    </>,
    '/tickets/detail-id?tab=history#activity',
  );
  fireEvent.change(await screen.findByLabelText('Email address'), {
    target: { value: 'a@test.local' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'TestPassword123!' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(
    await screen.findByRole('heading', { name: 'Access request' }),
  ).toBeTruthy();
  expect(screen.getByTestId('location').textContent).toBe(
    '/tickets/detail-id?tab=history#activity',
  );
});
it('redirects authenticated login visits and unknown paths to the overview', async () => {
  mount(
    <>
      <App />
      <LocationProbe />
    </>,
    '/login',
  );
  expect(
    await screen.findByRole('heading', { name: 'Your service overview' }),
  ).toBeTruthy();
  expect(screen.getByTestId('location').textContent).toBe('/');
});
it('redirects unknown authenticated paths to the overview', async () => {
  mount(
    <>
      <App />
      <LocationProbe />
    </>,
    '/missing-page',
  );
  expect(
    await screen.findByRole('heading', { name: 'Your service overview' }),
  ).toBeTruthy();
  expect(screen.getByTestId('location').textContent).toBe('/');
});

it('keeps a selected page when the initial search has not changed', async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path) =>
    path.startsWith('/tickets?')
      ? Promise.resolve({
          data: {
            tickets: [detail.ticket],
            total: 25,
            page: Number(
              new URL(path, 'http://localhost').searchParams.get('page'),
            ),
            pages: 2,
          },
        })
      : original(path),
  );
  mount(<App />, '/tickets');
  await screen.findByText('25 requests');
  fireEvent.click(screen.getByTitle('Next Page'));
  await waitFor(() =>
    expect(
      api.get.mock.calls.some(
        ([path]) => path.startsWith('/tickets?') && path.includes('page=2'),
      ),
    ).toBe(true),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
  expect(screen.getByText('21–25 of 25 requests')).toBeTruthy();
});

it('explains an empty admin dashboard without offering client-only creation', async () => {
  mount(<Dashboard user={{ ...clientUser, role: 'platform_admin' }} />);
  expect(
    await screen.findByText('Requests appear when clients submit them.'),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Create request/ })).toBeNull();
});

it('allows a client to post a public comment without an internal visibility control', async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path) =>
    path === '/tickets/detail-id'
      ? Promise.resolve({ data: detail })
      : original(path),
  );
  api.post.mockResolvedValue({ data: { activity: {} } });
  mount(<App />, '/tickets/detail-id');
  fireEvent.change(await screen.findByLabelText('Message'), {
    target: { value: 'A client follow-up' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith('/tickets/detail-id/comments', {
      message: 'A client follow-up',
    }),
  );
  expect(screen.queryByLabelText('Visibility')).toBeNull();
});

describe('settings navigation and authentication', () => {
  it('opens Settings from the profile menu', async () => {
    mount();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Open profile menu' }),
    );
    fireEvent.click(await screen.findByRole('link', { name: 'Settings' }));
    expect(
      await screen.findByRole('heading', { name: 'Settings', level: 1 }),
    ).toBeTruthy();
    expect(
      screen.getByRole('navigation', { name: 'Settings sections' }),
    ).toBeTruthy();
  });
  it.each(['client_user', 'platform_admin'])(
    'allows an authenticated %s to open Settings directly',
    async (role) => {
      const fallback = api.get.getMockImplementation();
      api.get.mockImplementation((path) =>
        path === '/auth/me'
          ? Promise.resolve({ data: { user: { ...clientUser, role } } })
          : fallback(path),
      );
      mount(<App />, '/settings');
      expect(
        await screen.findByRole('heading', { name: 'Settings', level: 1 }),
      ).toBeTruthy();
      expect(screen.getByRole('group', { name: 'Theme choices' })).toBeTruthy();
    },
  );
  it('requires login for a direct Settings URL', async () => {
    api.get.mockRejectedValue({ response: { status: 401 } });
    mount(<App />, '/settings');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Settings', level: 1 }),
    ).toBeNull();
  });
});

describe('sidebar visibility and board route protection', () => {
  it('closes and reopens the desktop sidebar with a saved preference', async () => {
    mount();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Close sidebar' }),
    );
    expect(
      screen.queryByRole('complementary', { name: 'Main navigation' }),
    ).toBeNull();
    expect(localStorage.getItem('zartash.sidebar.closed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Open sidebar' }));
    expect(
      screen.getByRole('complementary', { name: 'Main navigation' }),
    ).toBeTruthy();
    expect(localStorage.getItem('zartash.sidebar.closed')).toBe('false');
  });
  it('restores a closed sidebar while keeping its reopen control available', async () => {
    localStorage.setItem('zartash.sidebar.closed', 'true');
    mount();
    expect(
      await screen.findByRole('button', { name: 'Open sidebar' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('complementary', { name: 'Main navigation' }),
    ).toBeNull();
  });
  it('redirects a client away from an admin client board', async () => {
    mount(<App />, '/companies/aaaaaaaaaaaaaaaaaaaaaaaa/board');
    expect(
      await screen.findByRole('heading', { name: 'Service requests' }),
    ).toBeTruthy();
    expect(
      api.get.mock.calls.some(([path]) => path.startsWith('/companies/')),
    ).toBe(false);
  });
});
