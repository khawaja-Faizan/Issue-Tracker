import { ConfigProvider } from 'antd';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthContext } from '../src/auth/AuthContext.js';
import Register from '../src/pages/Register.jsx';
import ActivateAccount from '../src/pages/ActivateAccount.jsx';
import NotificationBell from '../src/notifications/NotificationBell.jsx';
import Companies from '../src/pages/Companies.jsx';
import { BusinessContext } from '../src/business/BusinessContext.js';
import { api } from '../src/api.js';
const { socket, handlers } = vi.hoisted(() => {
  const handlers = {};
  return {
    handlers,
    socket: {
      on: vi.fn((name, fn) => {
        handlers[name] = fn;
      }),
      off: vi.fn(),
      disconnect: vi.fn(),
    },
  };
});
vi.mock('socket.io-client', () => ({ io: vi.fn(() => socket) }));
vi.mock('../src/api.js', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    defaults: { baseURL: '/api' },
  },
  messageOf: (error) => error.response?.data?.error || error.message,
}));
const password = 'FrontendPassword123!';
function Location() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname}
      {location.hash}
      {location.state?.successMessage}
    </output>
  );
}
const testClients = [];
afterEach(() => {
  for (const client of testClients.splice(0)) client.clear();
});
function mount(element, path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  testClients.push(queryClient);
  const rendered = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={{ user: null }}>
          <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </ConfigProvider>,
  );
  return { queryClient, ...rendered };
}
function contact(entityLabel = 'Company name') {
  fireEvent.change(screen.getByLabelText(entityLabel), {
    target: { value: 'Fresh company' },
  });
  fireEvent.change(screen.getByLabelText("Contact person's full name"), {
    target: { value: 'Fresh Contact' },
  });
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'fresh@example.test' },
  });
}
function passwords() {
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText('Confirm password'), {
    target: { value: password },
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(handlers)) delete handlers[key];
  api.get.mockResolvedValue({
    data: {
      notifications: [
        {
          _id: 'notification-id',
          ticketId: 'ticket-id',
          ticketTitle: 'New service request',
          companyName: 'Company A',
          type: 'ticket_created',
          createdAt: new Date().toISOString(),
          readAt: null,
        },
      ],
      unreadCount: 1,
      total: 1,
    },
  });
  api.post.mockResolvedValue({ data: { ok: true } });
  api.patch.mockResolvedValue({ data: { ok: true } });
});
describe('account forms', () => {
  it('registers the company and redirects to login with clear success feedback', async () => {
    mount(
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Location />} />
      </Routes>,
      '/register',
    );
    contact();
    passwords();
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/register', {
        companyName: 'Fresh company',
        name: 'Fresh Contact',
        email: 'fresh@example.test',
        password,
        confirmPassword: password,
      }),
    );
    expect(
      await screen.findByText(/Your company workspace is ready/),
    ).toBeTruthy();
  });
  it('shows duplicate-email errors without navigating or claiming email verification', async () => {
    api.post.mockRejectedValue({
      response: {
        data: { error: 'An account with this email already exists' },
      },
    });
    mount(<Register />, '/register');
    contact();
    passwords();
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    expect(
      await screen.findByText('An account with this email already exists'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Email ownership is not verified yet/),
    ).toBeTruthy();
  });
  it('keeps activation tokens out of the address bar and submits them only in the body', async () => {
    const token = 'a'.repeat(64);
    mount(
      <>
        <Routes>
          <Route path="/activate" element={<ActivateAccount />} />
          <Route path="/login" element={<p>Account activated</p>} />
        </Routes>
        <Location />
      </>,
      `/activate#token=${token}`,
    );
    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/activate'),
    );
    passwords();
    fireEvent.click(screen.getByRole('button', { name: 'Activate account' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/activate', {
        token,
        password,
        confirmPassword: password,
      }),
    );
    expect(await screen.findByText('Account activated')).toBeTruthy();
  });
  it('rejects an invalid activation URL without submitting a password', async () => {
    mount(<ActivateAccount />, '/activate');
    expect(screen.getByText(/This activation link is invalid/)).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Activate account' }),
    ).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });
});
describe('notification drawer', () => {
  it('shows a scrollable client notification list and navigates to its actual ticket after marking it read', async () => {
    mount(
      <>
        <NotificationBell user={{ id: 'client', role: 'client_user' }} />
        <Routes>
          <Route path="/tickets/ticket-id" element={<h1>Correct ticket</h1>} />
        </Routes>
      </>,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Notifications, 1 unread' }),
    );
    expect(
      await screen.findByRole('region', { name: 'Notification list' }),
    ).toBeTruthy();
    fireEvent.click(await screen.findByText('New service request'));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/notifications/notification-id/read',
        {},
      ),
    );
    expect(
      await screen.findByRole('heading', { name: 'Correct ticket' }),
    ).toBeTruthy();
  });
  it('refreshes on reconnect/events without appending duplicate records and cleans up the socket', async () => {
    const { queryClient, unmount } = mount(
      <NotificationBell user={{ id: 'admin' }} />,
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await screen.findByRole('button', { name: 'Notifications, 1 unread' });
    act(() => {
      handlers.connect();
      handlers['notification:created']({
        _id: 'notification-id',
        ticketId: 'ticket-id',
      });
      handlers['notification:created']({
        _id: 'notification-id',
        ticketId: 'ticket-id',
      });
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 1 unread' }),
    );
    expect(await screen.findAllByText('New service request')).toHaveLength(1);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['notifications', 'admin'],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['ticket', 'ticket-id'],
    });
    unmount();
    expect(socket.off).toHaveBeenCalledWith(
      'notification:created',
      expect.any(Function),
    );
    expect(socket.disconnect).toHaveBeenCalled();
  });
  it('marks all notifications read through the owner-scoped API', async () => {
    mount(<NotificationBell user={{ id: 'admin' }} />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Notifications, 1 unread' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /Mark all as read/ }),
    );
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/notifications/read-all', {}),
    );
  });
});
it('refreshes companies and selector options after admin creation before viewing the new context', async () => {
  const company = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Fresh company' };
  const selectBusiness = vi.fn();
  api.get.mockResolvedValue({ data: { companies: [], total: 0 } });
  api.post.mockResolvedValue({
    data: { organisation: company, activationStatus: 'sent' },
  });
  const { queryClient } = mount(
    <BusinessContext.Provider value={{ selectBusiness }}>
      <Companies />
    </BusinessContext.Provider>,
  );
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  expect(screen.getByRole('heading', { name: 'Clients' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Users' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Create client/ }));
  contact('Client name');
  fireEvent.click(
    screen.getByRole('button', { name: 'Create client and invite contact' }),
  );
  await screen.findByText('Client created. An activation email has been sent.');
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['organisations'] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['companies'] });
  fireEvent.click(
    screen.getByRole('button', { name: 'View client workspace' }),
  );
  expect(selectBusiness).toHaveBeenCalledWith(company._id);
});
