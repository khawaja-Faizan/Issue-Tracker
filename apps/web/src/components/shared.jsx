import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Skeleton } from 'antd';
import {
  ClockCircleOutlined,
  CheckCircleOutlined,
  MinusCircleOutlined,
  SyncOutlined,
  ArrowUpOutlined,
  MinusOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api, messageOf } from '../api.js';
export const statusLabels = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};
export const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};
export const statusColors = {
  open: 'var(--info)',
  in_progress: 'var(--warning)',
  resolved: 'var(--success)',
  closed: 'var(--muted)',
};
export const priorityColors = {
  low: 'var(--muted)',
  medium: 'var(--info)',
  high: 'var(--high)',
  urgent: 'var(--danger)',
};
const statusIcons = {
  open: ClockCircleOutlined,
  in_progress: SyncOutlined,
  resolved: CheckCircleOutlined,
  closed: MinusCircleOutlined,
};
const priorityIcons = {
  low: MinusOutlined,
  medium: MinusOutlined,
  high: ArrowUpOutlined,
  urgent: ExclamationCircleOutlined,
};
export const formatDate = (value) => dayjs(value).format('DD MMM YYYY, HH:mm');
export const ticketReference = (id) =>
  `ZT-${String(id).slice(-6).toUpperCase()}`;
/** React Query owns cached state; Axios uses the cancellation signal for identity changes. */
export function useApi(key, path) {
  return useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await api.get(path, { signal })).data,
  });
}
export function Status({ value }) {
  const Icon = statusIcons[value] || MinusOutlined;
  return (
    <span className={`status-badge status-${value}`}>
      <Icon />
      {statusLabels[value] || value}
    </span>
  );
}
export function Priority({ value }) {
  const Icon = priorityIcons[value] || MinusOutlined;
  return (
    <span className={`priority-badge priority-${value}`}>
      <Icon />
      {priorityLabels[value] || value}
    </span>
  );
}
export function Failure({ error, onRetry }) {
  return (
    <Alert
      className="error-panel"
      type="error"
      showIcon
      message={messageOf(error)}
      action={
        onRetry && (
          <Button size="small" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}
export function Loading() {
  return (
    <div className="loading-panel" role="status" aria-label="Loading workspace">
      <Skeleton active title paragraph={{ rows: 3 }} />
      <div className="loading-cards">
        {[1, 2, 3, 4].map((key) => (
          <Skeleton.Node
            key={key}
            active
            style={{ width: '100%', height: 112 }}
          />
        ))}
      </div>
      <Skeleton active paragraph={{ rows: 5 }} />
      <span className="sr-only">Loading workspace…</span>
    </div>
  );
}
