import AttachmentPicker from '../attachments/AttachmentPicker.jsx';
import { Button, Drawer, Form, Input, Select } from 'antd';
import {
  Failure,
  statusLabels,
  priorityLabels,
} from '../components/shared.jsx';

export default function CreateBoardTicket({
  open,
  onClose,
  onSubmit,
  form,
  pending,
  error,
  assignees,
  assigneesUnavailable,
  companyName,
}) {
  return (
    <Drawer
      title={`Create request for ${companyName}`}
      width={480}
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      destroyOnClose
    >
      <p className="account-intro">
        This request belongs to this client. Your administrator identity is
        recorded in its history.
      </p>
      {error && <Failure error={error} />}
      <Form
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        disabled={pending}
      >
        <Form.Item
          name="title"
          label="Request title"
          rules={[{ required: true, whitespace: true, min: 3, max: 160 }]}
        >
          <Input maxLength={160} />
        </Form.Item>
        <Form.Item
          name="description"
          label="Description"
          rules={[{ required: true, whitespace: true, min: 5, max: 5000 }]}
        >
          <Input.TextArea rows={5} maxLength={5000} showCount />
        </Form.Item>
        <Form.Item
          name="priority"
          label="Priority"
          rules={[{ required: true }]}
        >
          <Select
            options={Object.entries(priorityLabels).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="status"
          label="Initial status"
          rules={[{ required: true }]}
        >
          <Select
            options={Object.entries(statusLabels).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
        <Form.Item name="assignedTo" label="Assign to administrator">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Unassigned"
            disabled={pending || assigneesUnavailable}
            options={assignees.map((user) => ({
              value: user._id,
              label: user.name,
            }))}
          />
        </Form.Item>
        <Form.Item name="attachments">
          <AttachmentPicker disabled={pending} />
        </Form.Item>
        <Button
          block
          htmlType="submit"
          type="primary"
          loading={pending}
          disabled={pending}
        >
          Create request
        </Button>
      </Form>
    </Drawer>
  );
}
