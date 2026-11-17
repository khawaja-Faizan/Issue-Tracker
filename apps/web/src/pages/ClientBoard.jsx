import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Form, Segmented } from 'antd';
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons';
import { PageHeader } from '../design/primitives.jsx';
import {
  Failure,
  Loading,
  useApi,
  statusLabels,
} from '../components/shared.jsx';
import { useBusiness } from '../business/useBusiness.js';
import { useBoardActions } from '../board/useBoardActions.js';
import BoardColumn from '../board/BoardColumn.jsx';
import CreateBoardTicket from '../board/CreateBoardTicket.jsx';

export default function ClientBoard() {
  const { companyId } = useParams();
  const { selectBusiness } = useBusiness();
  const company = useApi(
    ['board-company', companyId],
    `/companies/${companyId}`,
  );
  const assignees = useApi(['assignees'], '/users/assignees');
  const [archived, setArchived] = useState(false);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [form] = Form.useForm();
  const actions = useBoardActions(companyId);
  useEffect(() => {
    if (company.data?.organisation) selectBusiness(companyId);
  }, [companyId, company.data, selectBusiness]);
  const submit = async (input) => {
    const success = await actions.submit(input);
    if (success) setAnnouncement(input.success);
    return success;
  };
  const move = (ticket, status) => {
    setDragging(null);
    if (ticket.status === status) return;
    return submit({
      ticketId: ticket._id,
      action: 'status',
      values: { status },
      success: `Request moved to ${statusLabels[status]}`,
    });
  };
  const create = (status = 'open') => {
    actions.reset();
    form.resetFields();
    form.setFieldsValue({ priority: 'medium', status, assignedTo: null });
    setOpen(true);
  };
  if (company.isPending) return <Loading />;
  if (company.error)
    return <Failure error={company.error} onRetry={company.refetch} />;
  const name = company.data.organisation.name;
  return (
    <>
      <Link className="back-link" to="/companies">
        <ArrowLeftOutlined /> All clients
      </Link>
      <PageHeader
        eyebrow="CLIENT REQUEST BOARD"
        title={name}
        description="Move requests through each status, assign your team and keep the full history."
        actions={
          <Button
            type="primary"
            aria-label="Create request"
            icon={<PlusOutlined />}
            disabled={actions.pending}
            onClick={() => create()}
          >
            Create request
          </Button>
        }
      />
      <div className="board-toolbar">
        <Segmented
          aria-label="Board view"
          value={archived}
          onChange={(value) => {
            setArchived(value);
            setDragging(null);
          }}
          options={[
            { label: 'Active requests', value: false },
            { label: 'Archived requests', value: true },
          ]}
        />
        <p>
          {archived
            ? 'Archived cards can be restored. Client requests and their history remain available.'
            : 'Drag a card by its grip, or use Move to for keyboard and touch.'}
        </p>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {assignees.error && (
        <Failure error={assignees.error} onRetry={assignees.refetch} />
      )}
      <div
        className="client-board"
        aria-label={`${name} request board`}
        aria-busy={actions.pending}
      >
        {Object.keys(statusLabels).map((status) => (
          <BoardColumn
            key={status}
            companyId={companyId}
            status={status}
            archived={archived}
            dragging={dragging}
            onDrop={(next) => {
              if (dragging) move(dragging, next);
            }}
            onCreate={create}
            pending={actions.pending}
            assignees={assignees.data?.users || []}
            assigneesUnavailable={
              assignees.isPending || Boolean(assignees.error)
            }
            onMove={move}
            onAssign={(ticket, userId) =>
              submit({
                ticketId: ticket._id,
                action: 'assign',
                values: { userId },
                success: userId ? 'Request assigned' : 'Assignment cleared',
              })
            }
            onArchive={(ticket, value) =>
              submit({
                ticketId: ticket._id,
                action: 'archive',
                values: { archived: value },
                success: value ? 'Request archived' : 'Request restored',
              })
            }
            onDragStart={setDragging}
            onDragEnd={() => setDragging(null)}
          />
        ))}
      </div>
      <CreateBoardTicket
        open={open}
        onClose={() => setOpen(false)}
        form={form}
        pending={actions.pending}
        error={actions.error}
        assignees={assignees.data?.users || []}
        assigneesUnavailable={assignees.isPending || Boolean(assignees.error)}
        companyName={name}
        onSubmit={async (values) => {
          if (
            await submit({
              values: { ...values, assignedTo: values.assignedTo || null },
              success: 'Request created',
            })
          )
            setOpen(false);
        }}
      />
    </>
  );
}
