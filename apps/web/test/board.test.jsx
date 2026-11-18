import { ConfigProvider } from 'antd';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  within,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ClientBoard from '../src/pages/ClientBoard.jsx';
import { BusinessContext } from '../src/business/BusinessContext.js';
import { api } from '../src/api.js';
vi.mock('../src/api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
  messageOf: (error) => error.message,
}));
const companyId = 'a'.repeat(24);
const ticketId = 'c'.repeat(24);
const adminId = 'd'.repeat(24);
const base = `/companies/${companyId}/tickets`;
let records, client;
const selectBusiness = vi.fn();
function mount() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <QueryClientProvider client={client}>
        <BusinessContext.Provider value={{ selectBusiness }}>
          <MemoryRouter initialEntries={[`/companies/${companyId}/board`]}>
            <Routes>
              <Route
                path="/companies/:companyId/board"
                element={<ClientBoard />}
              />
            </Routes>
          </MemoryRouter>
        </BusinessContext.Provider>
      </QueryClientProvider>
    </ConfigProvider>,
  );
}
afterEach(() => client?.clear());
beforeEach(() => {
  vi.resetAllMocks();
  records = [
    {
      _id: ticketId,
      title: 'Access request',
      priority: 'high',
      status: 'open',
      assignedTo: null,
      archivedAt: null,
      createdAt: '2026-11-17T08:00:00Z',
    },
  ];
  api.get.mockImplementation(async (path) => {
    if (path === `/companies/${companyId}`)
      return { data: { organisation: { _id: companyId, name: 'Company A' } } };
    if (path === '/users/assignees')
      return { data: { users: [{ _id: adminId, name: 'Board Admin' }] } };
    if (path.startsWith(base + '?')) {
      const query = new URLSearchParams(path.split('?')[1]);
      const tickets = records.filter(
        (ticket) =>
          ticket.status === query.get('status') &&
          Boolean(ticket.archivedAt) === (query.get('archived') === 'true'),
      );
      return {
        data: {
          tickets: tickets.map((ticket) => ({ ...ticket })),
          total: tickets.length,
          page: 1,
          pages: tickets.length ? 1 : 0,
        },
      };
    }
    throw new Error(`Unexpected API path ${path}`);
  });
  api.patch.mockImplementation(async (path, values) => {
    const ticket = records.find((ticket) => path.includes(ticket._id));
    if (path.endsWith('/status')) ticket.status = values.status;
    if (path.endsWith('/assign'))
      ticket.assignedTo = values.userId
        ? { _id: adminId, name: 'Board Admin' }
        : null;
    if (path.endsWith('/archive'))
      ticket.archivedAt = values.archived ? '2026-11-17T09:00:00Z' : null;
    return { data: { ticket: { ...ticket } } };
  });
  api.post.mockImplementation(async (_path, values) => {
    const ticket = {
      ...values,
      _id: 'e'.repeat(24),
      createdAt: '2026-11-17T09:00:00Z',
      archivedAt: null,
    };
    records.push(ticket);
    return { data: { ticket } };
  });
});
async function openBoard() {
  mount();
  return screen.findByRole('article', { name: 'Access request' });
}
async function selectOption(label, value) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click((await screen.findAllByText(value, { exact: true })).at(-1));
}
describe('admin client board interactions', () => {
  it('renders four scoped columns and binds the header context to the URL company', async () => {
    const card = await openBoard();
    expect(
      within(screen.getByRole('region', { name: 'Open requests' })).getByRole(
        'article',
        { name: 'Access request' },
      ),
    ).toBe(card);
    for (const name of ['In progress', 'Resolved', 'Closed'])
      expect(
        screen.getByRole('region', { name: `${name} requests` }),
      ).toBeTruthy();
    expect(selectBusiness).toHaveBeenCalledWith(companyId);
    expect(
      within(card)
        .getByRole('link', { name: 'Access request' })
        .getAttribute('href'),
    ).toBe(`/tickets/${ticketId}`);
    expect(api.get).toHaveBeenCalledWith(
      `${base}?status=open&archived=false&page=1`,
      expect.objectContaining({ signal: expect.anything() }),
    );
  });
  it('moves a dragged card only after the scoped API succeeds', async () => {
    const card = await openBoard();
    const transfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };
    fireEvent.dragStart(card.querySelector('[draggable="true"]'), {
      dataTransfer: transfer,
    });
    const target = screen.getByRole('region', { name: 'In progress requests' });
    fireEvent.dragOver(target, { dataTransfer: transfer });
    fireEvent.drop(target, { dataTransfer: transfer });
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`${base}/${ticketId}/status`, {
        status: 'in_progress',
      }),
    );
    expect(
      await within(target).findByRole('article', { name: 'Access request' }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Open requests' })).queryByRole(
        'article',
      ),
    ).toBeNull();
  });
  it('offers a non-drag status control and keeps the card in place on a failed write', async () => {
    await openBoard();
    api.patch.mockRejectedValueOnce(new Error('Status update failed'));
    await selectOption('Status for Access request', 'Resolved');
    expect(await screen.findByText('Status update failed')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Open requests' })).getByRole(
        'article',
      ),
    ).toBeTruthy();
    expect(
      within(
        screen.getByRole('region', { name: 'Resolved requests' }),
      ).queryByRole('article'),
    ).toBeNull();
  });
  it('creates a request in the URL company without accepting tenant identity in the body', async () => {
    await openBoard();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Create request', exact: true })[0],
    );
    const drawer = await screen.findByRole('dialog', {
      name: 'Create request for Company A',
    });
    fireEvent.change(within(drawer).getByLabelText('Request title'), {
      target: { value: 'New board request' },
    });
    fireEvent.change(within(drawer).getByLabelText('Description'), {
      target: { value: 'The requested service needs a review.' },
    });
    fireEvent.click(
      within(drawer).getByRole('button', {
        name: 'Create request',
        exact: true,
      }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(base, {
        title: 'New board request',
        description: 'The requested service needs a review.',
        priority: 'medium',
        status: 'open',
        assignedTo: null,
      }),
    );
    expect(
      await screen.findByRole('article', { name: 'New board request' }),
    ).toBeTruthy();
  });
  it('assigns, archives with confirmation and restores without deleting history', async () => {
    await openBoard();
    await selectOption('Assignee for Access request', 'Board Admin');
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`${base}/${ticketId}/assign`, {
        userId: adminId,
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Archive request/ }).disabled,
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: /Archive request/ }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Archive', exact: true }),
    );
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`${base}/${ticketId}/archive`, {
        archived: true,
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('article', { name: 'Access request' }),
      ).toBeNull(),
    );
    fireEvent.click(screen.getByText('Archived requests', { exact: true }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Restore request' }),
    );
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`${base}/${ticketId}/archive`, {
        archived: false,
      }),
    );
    fireEvent.click(screen.getByText('Active requests', { exact: true }));
    expect(
      await screen.findByRole('article', { name: 'Access request' }),
    ).toBeTruthy();
  });
  it('loads additional column pages without losing existing cards', async () => {
    const fallback = api.get.getMockImplementation();
    api.get.mockImplementation(async (path, options) => {
      if (path.startsWith(base + '?') && path.includes('status=open')) {
        const page = Number(
          new URLSearchParams(path.split('?')[1]).get('page'),
        );
        return {
          data: {
            tickets: [
              page === 1
                ? records[0]
                : {
                    ...records[0],
                    _id: 'f'.repeat(24),
                    title: 'Older request',
                  },
            ],
            total: 2,
            page,
            pages: 2,
          },
        };
      }
      return fallback(path, options);
    });
    await openBoard();
    fireEvent.click(
      screen.getByRole('button', { name: 'Load more open requests' }),
    );
    expect(
      await screen.findByRole('article', { name: 'Older request' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('article', { name: 'Access request' }),
    ).toBeTruthy();
  });
});

it('exposes admin board filters and sends literal search to the company-scoped API', async () => {
  mount();
  await screen.findByText('Access request');
  expect(
    screen.getByRole('combobox', { name: 'Filter board status' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('combobox', { name: 'Filter board priority' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('combobox', { name: 'Filter board assignee' }),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Search board requests'), {
    target: { value: 'Access' },
  });
  await waitFor(() =>
    expect(
      api.get.mock.calls.some(([path]) => path.includes('search=Access')),
    ).toBe(true),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByLabelText('Search board requests').value).toBe('');
});
