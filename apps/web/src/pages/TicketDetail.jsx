import AttachmentPicker from '../attachments/AttachmentPicker.jsx';
import { postRequest } from '../attachments/request.js';
import RequestImages from '../attachments/RequestImages.jsx';
import { useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Card,
  Divider,
  Form,
  Input,
  Select,
  Timeline,
  Typography,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  LockOutlined,
  MessageOutlined,
  SendOutlined,
  UserOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { api, messageOf } from '../api.js';
import {
  useApi,
  Failure,
  Loading,
  Status,
  Priority,
  formatDate,
  statusLabels,
  ticketReference,
} from '../components/shared.jsx';
import { PageHeader, EmptyPanel } from '../design/primitives.jsx';

export default function TicketDetail({ user }) {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const locks = useRef({});
  // The ticket ID comes from the URL; the server independently checks company membership.
  const { data, isLoading, error, refetch } = useApi(
    ['ticket', id],
    `/tickets/${id}`,
  );
  const admin = user.role === 'platform_admin';
  const [noteForm] = Form.useForm();
  const visibility = Form.useWatch('visibility', noteForm) || 'public';
  const {
    data: assignees,
    error: assigneeError,
    refetch: retryAssignees,
  } = useQuery({
    queryKey: ['assignees'],
    queryFn: async ({ signal }) =>
      (await api.get('/users/assignees', { signal })).data,
    enabled: admin,
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['ticket', id] });
    for (const key of ['tickets', 'dashboard', 'recent'])
      queryClient.invalidateQueries({ queryKey: [key] });
  };
  const options = (key, label) => ({
    onSuccess: () => {
      message.success(label);
      refresh();
    },
    onError: (error) => message.error(messageOf(error)),
    onSettled: () => {
      locks.current[key] = false;
    },
  });
  const statusMutation = useMutation({
    mutationFn: (status) => api.patch(`/tickets/${id}/status`, { status }),
    ...options('status', 'Status updated'),
  });
  const assignMutation = useMutation({
    mutationFn: (userId) => api.patch(`/tickets/${id}/assign`, { userId }),
    ...options('assign', 'Assigned'),
  });
  const noteMutation = useMutation({
    mutationFn: (values) =>
      admin
        ? postRequest(`/tickets/${id}/notes`, values)
        : postRequest(`/tickets/${id}/comments`, {
            message: values.message,
            attachments: values.attachments,
          }),
    ...options('note', admin ? 'Note added' : 'Comment added'),
    onSuccess: () => {
      noteForm.resetFields();
      message.success(admin ? 'Note added' : 'Comment added');
      refresh();
    },
  });
  // Synchronous locks complement disabled controls before the pending render is committed.
  const submit = (key, mutation) => (value) => {
    if (locks.current[key]) return;
    locks.current[key] = true;
    mutation.mutate(value);
  };
  if (isLoading) return <Loading />;
  if (error) return <Failure error={error} onRetry={refetch} />;
  // Client responses already exclude internal notes in the database query, not just in this view.
  const { ticket, activities } = data;
  const comments = activities.filter((activity) => activity.type === 'comment');
  const history = activities.filter((activity) => activity.type !== 'comment');
  return (
    <>
      <Link className="back-link" to="/tickets">
        <ArrowLeftOutlined /> All requests
      </Link>
      <PageHeader
        eyebrow={ticketReference(ticket._id)}
        title={ticket.title}
        description={
          <span className="detail-heading-meta">
            <Status value={ticket.status} />
            <Priority value={ticket.priority} />
            <span>Created {formatDate(ticket.createdAt)}</span>
          </span>
        }
      />
      <div className="detail-grid">
        <div className="detail-main">
          <Card
            className="detail-card description-card"
            title={
              <span>
                <FileTextOutlined /> Request details
              </span>
            }
          >
            <p className="description">{ticket.description}</p>
            <div className="description-footer">
              <Avatar size={25} icon={<UserOutlined />} />
              <span>
                Submitted by{' '}
                <strong>{ticket.createdBy?.name || 'Unavailable user'}</strong>
              </span>
            </div>
          </Card>
          <RequestImages
            ticketId={ticket._id}
            attachments={data.attachments}
            images={data.images}
          />
          <Card
            className="detail-card conversation-card"
            title="Conversation"
            extra={
              <span className="panel-kicker">{comments.length} MESSAGES</span>
            }
          >
            {comments.length ? (
              <div className="conversation-list">
                {comments.map((activity) => (
                  <article
                    key={activity._id}
                    className={`conversation-message ${(activity.actorRole || activity.actorId?.role) === 'client_user' ? 'conversation-client' : 'conversation-admin'} ${activity.visibility === 'internal' ? 'conversation-internal' : ''}`}
                  >
                    <div className="conversation-author">
                      <Avatar size={28}>
                        {activity.actorId?.name?.slice(0, 1) || '?'}
                      </Avatar>
                      <div>
                        <strong>
                          {activity.actorId?.name || 'Unavailable author'}
                        </strong>
                        <span>
                          {(activity.actorRole || activity.actorId?.role) ===
                          'client_user'
                            ? 'Client'
                            : (activity.actorRole || activity.actorId?.role) ===
                                'platform_admin'
                              ? 'Zartash administrator'
                              : 'Role unavailable'}
                        </span>
                      </div>
                      <time>{formatDate(activity.createdAt)}</time>
                    </div>
                    {activity.visibility === 'internal' && (
                      <span className="internal-label">
                        <LockOutlined /> Internal admin note
                      </span>
                    )}
                    <p className="activity-text">{activity.message}</p>
                    <RequestImages
                      ticketId={ticket._id}
                      attachments={activity.attachments}
                      compact
                    />
                  </article>
                ))}
              </div>
            ) : (
              <EmptyPanel
                title="Start the conversation"
                description="Questions, responses and updates stay together here."
              />
            )}
          </Card>
          <Card
            className="detail-card activity-card"
            title="Activity history"
            extra={
              <span className="panel-kicker">{history.length} UPDATES</span>
            }
          >
            {history.length ? (
              <Timeline
                items={history.map((activity) => ({
                  key: activity._id,
                  dot:
                    activity.type === 'comment' ? (
                      <MessageOutlined />
                    ) : (
                      <CheckCircleOutlined />
                    ),
                  children: (
                    <article
                      className={`activity-entry ${activity.visibility === 'internal' ? 'activity-internal' : ''}`}
                    >
                      <div className="activity-entry-heading">
                        <strong>{activity.actorId?.name || 'System'}</strong>
                        {activity.visibility === 'internal' && (
                          <span className="internal-label">
                            <LockOutlined /> Internal note
                          </span>
                        )}
                        <time>{formatDate(activity.createdAt)}</time>
                      </div>
                      <span className="activity-type">
                        {activity.type.replaceAll('_', ' ')}
                      </span>
                      <p className="activity-text">{activity.message}</p>
                      <RequestImages
                        ticketId={ticket._id}
                        attachments={activity.attachments}
                        compact
                      />
                    </article>
                  ),
                }))}
              />
            ) : (
              <EmptyPanel
                title="No activity yet"
                description="Status changes and updates will appear here."
              />
            )}
          </Card>
          <Card
            className="detail-card response-card"
            title={admin ? 'Add response or activity note' : 'Add a comment'}
          >
            <Form
              form={noteForm}
              layout="vertical"
              initialValues={{ visibility: 'public' }}
              onFinish={submit('note', noteMutation)}
              disabled={noteMutation.isPending}
            >
              <Form.Item
                name="message"
                label="Message"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    min: 1,
                    max: 2000,
                    message: 'Enter a message, up to 2,000 characters.',
                  },
                ]}
              >
                <Input.TextArea
                  rows={4}
                  maxLength={2000}
                  showCount
                  placeholder="Share an update or leave a note for the team…"
                />
              </Form.Item>
              <Form.Item name="attachments">
                <AttachmentPicker disabled={noteMutation.isPending} />
              </Form.Item>
              <div className="response-footer">
                {admin && (
                  <Form.Item name="visibility" label="Visibility">
                    <Select
                      options={[
                        { value: 'public', label: 'Visible to client' },
                        { value: 'internal', label: 'Internal admin note' },
                      ]}
                    />
                  </Form.Item>
                )}
                <Button
                  type="primary"
                  aria-label={admin ? 'Add note' : 'Add comment'}
                  htmlType="submit"
                  loading={noteMutation.isPending}
                  disabled={noteMutation.isPending}
                  icon={<SendOutlined />}
                >
                  {admin ? 'Add note' : 'Add comment'}
                </Button>
              </div>
              <p className="visibility-help">
                {admin && visibility === 'internal' ? (
                  <>
                    <LockOutlined /> Only platform administrators can read this
                    note.
                  </>
                ) : (
                  <>
                    <MessageOutlined />{' '}
                    {admin
                      ? 'This response will be visible to the client’s users.'
                      : 'This response will be visible to your company.'}
                  </>
                )}
              </p>
            </Form>
          </Card>
        </div>
        <aside className="detail-sidebar">
          <Card className="detail-card" title="Request information">
            <dl className="request-metadata">
              <div>
                <dt>{admin ? 'Client' : 'Business'}</dt>
                <dd>{ticket.organisationId?.name || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Created by</dt>
                <dd>{ticket.createdBy?.name || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <Status value={ticket.status} />
                </dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <Priority value={ticket.priority} />
                </dd>
              </div>
              <div>
                <dt>Assigned to</dt>
                <dd>{ticket.assignedTo?.name || 'Unassigned'}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDate(ticket.updatedAt || ticket.createdAt)}</dd>
              </div>
            </dl>
            <Divider />
            <div className="reference-copy">
              <span>Full request ID</span>
              <Typography.Text copyable={{ text: ticket._id }} code>
                {ticket._id}
              </Typography.Text>
            </div>
            {admin && (
              <>
                <Divider />
                <div className="management-label">
                  <LockOutlined /> ADMIN CONTROLS
                </div>
                <label className="control-label" htmlFor="ticket-status">
                  Update status
                </label>
                <Select
                  id="ticket-status"
                  aria-label="Update status"
                  value={ticket.status}
                  onChange={submit('status', statusMutation)}
                  loading={statusMutation.isPending}
                  disabled={statusMutation.isPending}
                  options={Object.entries(statusLabels).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
                <label className="control-label" htmlFor="ticket-assignee">
                  Assign to administrator
                </label>
                {assigneeError && (
                  <Failure error={assigneeError} onRetry={retryAssignees} />
                )}
                <Select
                  id="ticket-assignee"
                  aria-label="Assign to administrator"
                  placeholder="Choose assignee"
                  value={ticket.assignedTo?._id || undefined}
                  onChange={submit('assign', assignMutation)}
                  loading={assignMutation.isPending}
                  disabled={assignMutation.isPending || !!assigneeError}
                  options={(assignees?.users || []).map((person) => ({
                    value: person._id,
                    label: person.name,
                  }))}
                />
                <p className="control-help">
                  Changes are saved to the activity history.
                </p>
              </>
            )}
          </Card>
          {!admin && (
            <div className="detail-support">
              <MessageOutlined />
              <h3>Something else on your mind?</h3>
              <p>
                Keep a separate topic in its own request so every detail stays
                easy to find.
              </p>
              <Link className="text-link" to="/tickets/new">
                Create a request →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
