import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Input, Select, Pagination } from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  CloseOutlined,
  FilterOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth.js';
import { useBusiness, scopedPath } from '../business/useBusiness.js';
import {
  useApi,
  Failure,
  statusLabels,
  priorityLabels,
} from '../components/shared.jsx';
import TicketTable from '../components/TicketTable.jsx';
import { PageHeader } from '../design/primitives.jsx';
import { api } from '../api.js';

// Changing business remounts the queue so old status/search/page selections cannot hide its work.
export default function Tickets() {
  const { organisationId } = useBusiness();
  return <TicketQueue key={organisationId} />;
}
function TicketQueue() {
  const { user } = useAuth();
  const admin = user.role === 'platform_admin';
  const { organisationId, businessName } = useBusiness();
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assignee, setAssignee] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    // An unchanged initial search must not reset a page selected during the debounce window.
    if (input.trim() === search) return;
    const timeout = setTimeout(() => {
      setSearch(input.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timeout);
  }, [input, search]);
  const filters = { page, status, priority, assignee, search, sort };
  const { data, isLoading, error, refetch } = useApi(
    ['tickets', organisationId, filters],
    scopedPath('/tickets', organisationId, filters),
  );
  const { data: assignees, error: assigneeError } = useQuery({
    queryKey: ['assignees'],
    queryFn: async ({ signal }) =>
      (await api.get('/users/assignees', { signal })).data,
    enabled: admin,
  });
  const change = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const reset = () => {
    setStatus('');
    setPriority('');
    setAssignee('');
    setInput('');
    setSearch('');
    setSort('newest');
    setPage(1);
  };
  const active = !!(
    status ||
    priority ||
    assignee ||
    input ||
    sort !== 'newest'
  );
  const clear = <Button onClick={reset}>Clear filters</Button>;
  return (
    <>
      <PageHeader
        eyebrow={admin ? 'SERVICE QUEUE' : 'YOUR COMPANY'}
        title="Service requests"
        description={
          admin
            ? `Organize, prioritize and move requests forward${organisationId ? ` for ${businessName}` : ''}.`
            : 'Every request, every update. A shared view of the support your company needs.'
        }
        actions={
          !admin && (
            <Link to="/tickets/new">
              <Button type="primary" icon={<PlusOutlined />}>
                Create request
              </Button>
            </Link>
          )
        }
      />
      <div className="queue-toolbar surface">
        <div className="queue-search">
          <Input
            aria-label="Search requests"
            prefix={<SearchOutlined />}
            placeholder="Search title or request ID"
            allowClear
            maxLength={100}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <span className="queue-count">
            {isLoading ? 'Loading requests' : `${data?.total ?? 0} requests`}
          </span>
        </div>
        <div className="queue-filters">
          <span className="filter-caption">
            <FilterOutlined /> Filters
          </span>
          <Select
            aria-label="Filter status"
            value={status}
            onChange={change(setStatus)}
            options={[
              { value: '', label: 'All statuses' },
              ...Object.entries(statusLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Select
            aria-label="Filter priority"
            value={priority}
            onChange={change(setPriority)}
            options={[
              { value: '', label: 'All priorities' },
              ...Object.entries(priorityLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          {admin && (
            <Select
              aria-label="Filter assignee"
              value={assignee}
              disabled={!!assigneeError}
              onChange={change(setAssignee)}
              options={[
                { value: '', label: 'All assignees' },
                { value: 'unassigned', label: 'Unassigned' },
                ...(assignees?.users || []).map((person) => ({
                  value: person._id,
                  label: person.name,
                })),
              ]}
            />
          )}
          <Select
            aria-label="Sort requests"
            className="sort-select"
            value={sort}
            onChange={change(setSort)}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'updated', label: 'Recently updated' },
              { value: 'priority', label: 'Highest priority' },
              { value: 'title', label: 'Title A–Z' },
            ]}
          />
          {active && (
            <Button type="text" icon={<CloseOutlined />} onClick={reset}>
              Reset
            </Button>
          )}
        </div>
      </div>
      {assigneeError && <Failure error={assigneeError} />}
      <div aria-live="polite">
        {error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <TicketTable
            tickets={data?.tickets || []}
            loading={isLoading}
            admin={admin}
            sort={sort}
            onSort={change(setSort)}
            emptyAction={
              active
                ? clear
                : !admin && (
                    <Link to="/tickets/new">
                      <Button type="primary">Create request</Button>
                    </Link>
                  )
            }
          />
        )}
      </div>
      <div className="queue-pagination">
        <span>
          {data?.total
            ? `${(page - 1) * 20 + 1}–${Math.min(page * 20, data.total)} of ${data.total} requests`
            : 'No requests to display'}
        </span>
        <Pagination
          current={page}
          total={data?.total || 0}
          pageSize={20}
          showSizeChanger={false}
          onChange={setPage}
          size="small"
        />
      </div>
    </>
  );
}
