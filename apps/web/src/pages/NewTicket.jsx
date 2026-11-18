import AttachmentPicker from '../attachments/AttachmentPicker.jsx';
import { postRequest } from '../attachments/request.js';
import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Form, Button, Card, Input, Select, Divider, message } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  FileTextOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { messageOf } from '../api.js';
import { priorityLabels } from '../components/shared.jsx';
import { PageHeader } from '../design/primitives.jsx';

export default function NewTicket() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const pending = useRef(false);
  const mutation = useMutation({
    mutationFn: async (values) => (await postRequest('/tickets', values)).data,
    onSuccess: ({ ticket }) => {
      // Every summary can contain this new request; invalidate them before navigating.
      for (const key of ['tickets', 'dashboard', 'recent'])
        queryClient.invalidateQueries({ queryKey: [key] });
      message.success('Request created');
      navigate(`/tickets/${ticket._id}`);
    },
    onError: (error) => message.error(messageOf(error)),
    onSettled: () => {
      pending.current = false;
    },
  });
  const submit = (values) => {
    if (pending.current) return;
    pending.current = true;
    mutation.mutate(values);
  };
  return (
    <>
      <Link className="back-link" to="/tickets">
        <ArrowLeftOutlined /> Back to requests
      </Link>
      <PageHeader
        eyebrow="LET'S GET IT SORTED"
        title="Create a service request"
        description="Tell us what you need. We'll keep the details and every update together."
      />
      <div className="create-grid">
        <Card
          className="form-card"
          title={
            <span>
              <FileTextOutlined /> Request information
            </span>
          }
        >
          <Form
            form={form}
            layout="vertical"
            initialValues={{ priority: 'medium' }}
            onFinish={submit}
            disabled={mutation.isPending}
          >
            <Form.Item
              label="Request title"
              name="title"
              extra="A short, specific summary helps the team find the right next step."
              rules={[
                {
                  required: true,
                  whitespace: true,
                  min: 3,
                  max: 160,
                  message: 'Enter a title between 3 and 160 characters.',
                  transform: (value) => value?.trim(),
                },
              ]}
            >
              <Input
                size="large"
                placeholder="e.g. Access to our monthly service report"
                maxLength={160}
              />
            </Form.Item>
            <Form.Item
              label="Description"
              name="description"
              extra="Include what you need, what happened and any relevant context. Do not include passwords or other secrets."
              rules={[
                {
                  required: true,
                  whitespace: true,
                  min: 5,
                  max: 5000,
                  message: 'Provide details between 5 and 5,000 characters.',
                  transform: (value) => value?.trim(),
                },
              ]}
            >
              <Input.TextArea
                rows={7}
                placeholder="Share the details that will help us support you…"
                maxLength={5000}
                showCount
              />
            </Form.Item>
            <Form.Item
              label="Priority"
              name="priority"
              extra="Choose the level that best reflects the impact on your business."
              rules={[{ required: true, message: 'Select a priority.' }]}
            >
              <Select
                options={Object.entries(priorityLabels).map(
                  ([value, label]) => ({ value, label }),
                )}
              />
            </Form.Item>
            <Form.Item name="attachments">
              <AttachmentPicker disabled={mutation.isPending} />
            </Form.Item>
            <Divider />
            <div className="form-actions">
              <Button onClick={() => navigate('/tickets')}>Cancel</Button>
              <Button
                type="primary"
                aria-label="Submit request"
                htmlType="submit"
                loading={mutation.isPending}
                disabled={mutation.isPending}
              >
                Submit request <ArrowRightOutlined />
              </Button>
            </div>
          </Form>
        </Card>
        <aside className="request-guidance">
          <div className="eyebrow">WHAT HAPPENS NEXT</div>
          <h2>One place, from request to resolution.</h2>
          <ol>
            <li>
              <span>01</span>
              <div>
                <strong>Share the details</strong>
                <p>A clear description helps us understand your needs.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Follow the progress</strong>
                <p>
                  View status changes and responses on the request timeline.
                </p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Keep the history</strong>
                <p>
                  Your company can return to previous requests and their
                  outcomes.
                </p>
              </div>
            </li>
          </ol>
          <div className="guidance-security">
            <SafetyCertificateOutlined />
            <span>
              This request belongs to your company workspace. Only your company
              and authorized Zartash staff can view it.
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}
