import { Link, useNavigate } from 'react-router-dom';
import { Table, Skeleton, Avatar } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Priority, Status, formatDate, ticketReference } from './shared.jsx';
import { EmptyPanel } from '../design/primitives.jsx';

/** Real links support keyboard/new-tab navigation; row clicks are an additional shortcut. */
export default function TicketTable({
  tickets,
  loading,
  admin = false,
  sort,
  onSort,
  emptyAction,
}) {
  const navigate = useNavigate();
  const columns = [
    {
      title: 'Request',
      dataIndex: 'title',
      key: 'title',
      sortDirections: ['ascend'],
      sorter: !!onSort,
      sortOrder: sort === 'title' ? 'ascend' : null,
      render: (title, ticket) => (
        <div className="request-cell">
          <span className="ticket-reference">
            {ticketReference(ticket._id)}
          </span>
          <Link to={`/tickets/${ticket._id}`} className="ticket-link">
            {title}
          </Link>
        </div>
      ),
    },
    ...(admin
      ? [
          {
            title: 'Client',
            dataIndex: 'organisationId',
            key: 'company',
            responsive: ['lg'],
            render: (company) => (
              <span className="company-cell">
                <Avatar shape="square" size={27}>
                  {company?.name?.slice(0, 1) || '?'}
                </Avatar>
                {company?.name || 'Unavailable'}
              </span>
            ),
          },
        ]
      : []),
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => <Status value={value} />,
    },
    {
      title: 'Priority',
      dataIndex: 'priority',
      key: 'priority',
      sortDirections: ['descend'],
      sorter: !!onSort,
      sortOrder: sort === 'priority' ? 'descend' : null,
      render: (value) => <Priority value={value} />,
    },
    ...(admin
      ? [
          {
            title: 'Assignee',
            dataIndex: 'assignedTo',
            key: 'assignedTo',
            responsive: ['xl'],
            render: (user) =>
              user?.name || <span className="muted">Unassigned</span>,
          },
        ]
      : []),
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      responsive: ['md'],
      sorter: !!onSort,
      sortOrder:
        sort === 'newest' ? 'descend' : sort === 'oldest' ? 'ascend' : null,
      render: (value) => <span className="date-cell">{formatDate(value)}</span>,
    },
  ];
  if (loading)
    return (
      <div
        className="surface table-skeleton"
        role="status"
        aria-label="Loading requests"
      >
        <Skeleton active paragraph={{ rows: 5 }} />
      </div>
    );
  if (!tickets.length)
    return (
      <div className="surface">
        <EmptyPanel
          title="No matching requests"
          description="Try a different search, adjust your filters, or return to all requests."
          action={emptyAction}
        />
      </div>
    );
  return (
    <div className="surface ticket-table">
      <div className="desktop-table">
        <Table
          columns={columns}
          dataSource={tickets}
          rowKey="_id"
          pagination={false}
          onChange={(_pagination, _filters, sorter) => {
            if (!onSort) return;
            onSort(
              sorter.columnKey === 'priority'
                ? 'priority'
                : sorter.columnKey === 'title'
                  ? 'title'
                  : sorter.order === 'ascend'
                    ? 'oldest'
                    : 'newest',
            );
          }}
          onRow={(ticket) => ({
            onClick: (event) => {
              if (!event.target.closest('a,button'))
                navigate(`/tickets/${ticket._id}`);
            },
            className: 'clickable-row',
          })}
        />
      </div>
      <div className="mobile-tickets">
        {tickets.map((ticket) => (
          <Link
            className="mobile-ticket"
            key={ticket._id}
            to={`/tickets/${ticket._id}`}
          >
            <div className="mobile-ticket-top">
              <span className="ticket-reference">
                {ticketReference(ticket._id)}
              </span>
              <Status value={ticket.status} />
            </div>
            <strong>{ticket.title}</strong>
            {admin && (
              <span className="muted">{ticket.organisationId?.name}</span>
            )}
            <div className="mobile-ticket-bottom">
              <Priority value={ticket.priority} />
              <span>{formatDate(ticket.createdAt)}</span>
              <ArrowRightOutlined />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
