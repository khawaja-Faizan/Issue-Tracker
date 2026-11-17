import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Drawer,
  Form,
  Input,
  Pagination,
  Table,
  message,
} from 'antd';
import { PlusOutlined, SearchOutlined, BankOutlined } from '@ant-design/icons';
import { api, messageOf } from '../api.js';
import { useApi, Failure, formatDate } from '../components/shared.jsx';
import { ContactFields } from '../components/AccountForm.jsx';
import { PageHeader } from '../design/primitives.jsx';
import { useBusiness } from '../business/useBusiness.js';

function ActivationFeedback({ result, onView }) {
  return (
    <div className="activation-feedback">
      <Alert
        showIcon
        type={
          result.activationStatus === 'delivery_failed' ? 'warning' : 'success'
        }
        message={
          result.activationStatus === 'delivery_failed'
            ? 'Client created, but the invitation could not be delivered. Retry from the client list.'
            : result.activationStatus === 'development_link'
              ? 'Client created. Development invitation ready.'
              : 'Client created. An activation email has been sent.'
        }
      />
      {result.activationLink && (
        <div className="development-invite">
          <strong>Development-only activation link</strong>
          <p>
            This single-use link grants access to the new client account. Share
            it directly with the intended contact and open it in a separate
            private browser session. It expires in 24 hours.
          </p>
          <a href={result.activationLink} target="_blank" rel="noreferrer">
            Open account activation
          </a>
        </div>
      )}
      {onView && (
        <Button type="primary" onClick={onView}>
          View client workspace
        </Button>
      )}
    </div>
  );
}
export default function Companies() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { selectBusiness } = useBusiness();
  const lock = useRef(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState(null);
  const [invitation, setInvitation] = useState(null);
  const [form] = Form.useForm();
  const { data, isLoading, error, refetch } = useApi(
    ['companies', search, page],
    `/companies?page=${page}&search=${encodeURIComponent(search)}`,
  );
  const refresh = () =>
    Promise.all(
      ['companies', 'organisations'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  const create = useMutation({
    mutationFn: (values) =>
      api.post('/companies', values).then((response) => response.data),
    onSuccess: async (result) => {
      await refresh();
      setCreated(result);
      form.resetFields();
      message.success('Client created');
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  const resend = useMutation({
    mutationFn: (id) => api.post(`/users/${id}/activation`, {}),
    onSuccess: (response) => setInvitation(response.data),
    onError: (error) => message.error(messageOf(error)),
  });
  const columns = [
    {
      title: 'Client',
      dataIndex: 'name',
      render: (name, company) => (
        <Button
          type="link"
          className="company-name-button"
          onClick={() => {
            selectBusiness(company._id);
            navigate(`/companies/${company._id}/board`);
          }}
        >
          <BankOutlined />
          {name}
        </Button>
      ),
    },
    { title: 'Created', dataIndex: 'createdAt', render: formatDate },
    { title: 'Users', dataIndex: 'clientCount' },
    { title: 'Tickets', dataIndex: 'ticketCount' },
    {
      title: 'Activation',
      dataIndex: 'pendingClientIds',
      render: (ids) =>
        ids?.length ? (
          <div className="pending-invitations">
            {ids.map((id, index) => (
              <Button
                key={id}
                size="small"
                loading={resend.isPending && resend.variables === id}
                disabled={resend.isPending}
                onClick={() => resend.mutate(id)}
              >
                Resend invitation{ids.length > 1 ? ` ${index + 1}` : ''}
              </Button>
            ))}
          </div>
        ) : (
          <span className="muted">No pending invitations</span>
        ),
    },
  ];
  return (
    <>
      <PageHeader
        eyebrow="CUSTOMER RELATIONSHIPS"
        title="Clients"
        description="Manage client workspaces and their users. Users activate their accounts with their own password."
        actions={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setCreated(null);
              create.reset();
              setOpen(true);
            }}
          >
            Create client
          </Button>
        }
      />
      <div className="queue-toolbar surface">
        <div className="queue-search">
          <Input
            aria-label="Search clients"
            prefix={<SearchOutlined />}
            placeholder="Search clients by name"
            allowClear
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <span className="queue-count">{data?.total ?? 0} clients</span>
        </div>
      </div>
      {invitation && (
        <Card className="detail-card">
          <ActivationFeedback result={invitation} />
          <Button type="text" onClick={() => setInvitation(null)}>
            Dismiss
          </Button>
        </Card>
      )}
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : (
        <div className="surface companies-table">
          <Table
            rowKey="_id"
            columns={columns}
            dataSource={data?.companies || []}
            loading={isLoading}
            pagination={false}
            scroll={{ x: 720 }}
            locale={{ emptyText: 'No clients match this search.' }}
          />
        </div>
      )}
      <div className="queue-pagination">
        <span>{data?.total ?? 0} client workspaces</span>
        <Pagination
          pageSize={20}
          total={data?.total || 0}
          current={page}
          showSizeChanger={false}
          onChange={setPage}
        />
      </div>
      <Drawer
        title="Create a client workspace"
        open={open}
        onClose={() => {
          if (!create.isPending) setOpen(false);
        }}
        width={480}
        destroyOnClose
      >
        {created ? (
          <ActivationFeedback
            result={created}
            onView={() => {
              selectBusiness(created.organisation._id);
              setOpen(false);
              navigate(`/companies/${created.organisation._id}/board`);
            }}
          />
        ) : (
          <>
            <p className="account-intro">
              Create the client workspace and its first user. The user sets
              their password through an activation invitation.
            </p>
            {create.error && (
              <Failure
                error={{
                  message: messageOf(create.error).replace(
                    /\bcompany\b/gi,
                    'client',
                  ),
                }}
              />
            )}
            <Form
              form={form}
              layout="vertical"
              onFinish={(values) => {
                if (lock.current) return;
                lock.current = true;
                create.mutate(values);
              }}
              disabled={create.isPending}
            >
              <ContactFields entityLabel="Client name" />
              <Button
                block
                type="primary"
                htmlType="submit"
                loading={create.isPending}
                disabled={create.isPending}
              >
                Create client and invite contact
              </Button>
            </Form>
          </>
        )}
      </Drawer>
    </>
  );
}
