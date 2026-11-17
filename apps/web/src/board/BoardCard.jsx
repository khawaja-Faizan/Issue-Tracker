import { Link } from 'react-router-dom';
import { Button, Popconfirm, Select } from 'antd';
import { HolderOutlined, InboxOutlined, UndoOutlined } from '@ant-design/icons';
import {
  Priority,
  formatDate,
  statusLabels,
  ticketReference,
} from '../components/shared.jsx';

/** Native dragging has explicit status controls as an equivalent for keyboard and touch users. */
export default function BoardCard({
  ticket,
  archived,
  pending,
  assignees,
  assigneesUnavailable,
  onMove,
  onAssign,
  onArchive,
  onDragStart,
  onDragEnd,
}) {
  return (
    <article
      className={`board-card${pending ? ' board-card-pending' : ''}`}
      aria-label={ticket.title}
    >
      <div className="board-card-heading">
        <span className="ticket-reference">{ticketReference(ticket._id)}</span>
        {!archived && (
          <span
            className="board-drag-handle"
            draggable={!pending}
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', ticket._id);
              event.dataTransfer.effectAllowed = 'move';
              onDragStart(ticket);
            }}
            onDragEnd={onDragEnd}
            title="Drag to a status column"
            aria-hidden="true"
          >
            <HolderOutlined />
          </span>
        )}
      </div>
      <Link className="board-card-title" to={`/tickets/${ticket._id}`}>
        {ticket.title}
      </Link>
      <div className="board-card-meta">
        <Priority value={ticket.priority} />
        <time dateTime={ticket.createdAt}>{formatDate(ticket.createdAt)}</time>
      </div>
      {archived ? (
        <Button
          block
          icon={<UndoOutlined />}
          aria-label="Restore request"
          disabled={pending}
          onClick={() => onArchive(ticket, false)}
        >
          Restore request
        </Button>
      ) : (
        <>
          <label className="board-field-label" htmlFor={`move-${ticket._id}`}>
            Move to
          </label>
          <Select
            id={`move-${ticket._id}`}
            aria-label={`Status for ${ticket.title}`}
            value={ticket.status}
            options={Object.entries(statusLabels).map(([value, label]) => ({
              value,
              label,
            }))}
            disabled={pending}
            onChange={(status) => onMove(ticket, status)}
          />
          <label className="board-field-label" htmlFor={`assign-${ticket._id}`}>
            Assigned to
          </label>
          <Select
            id={`assign-${ticket._id}`}
            aria-label={`Assignee for ${ticket.title}`}
            value={ticket.assignedTo?._id || undefined}
            placeholder="Unassigned"
            allowClear
            showSearch
            optionFilterProp="label"
            options={assignees.map((user) => ({
              value: user._id,
              label: user.name,
            }))}
            disabled={pending || assigneesUnavailable}
            onChange={(userId) => onAssign(ticket, userId || null)}
          />
          <Popconfirm
            title="Archive this request?"
            overlayClassName="board-archive-confirm"
            description="Remove it from the active board. The client request and its history are kept."
            okText="Archive"
            onConfirm={() => onArchive(ticket, true)}
            disabled={pending}
          >
            <Button
              type="text"
              icon={<InboxOutlined />}
              disabled={pending}
              className="board-archive"
              aria-label="Archive request"
            >
              Archive request
            </Button>
          </Popconfirm>
        </>
      )}
    </article>
  );
}
