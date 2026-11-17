import { Button, Card, Typography } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <Typography.Title level={1}>{title}</Typography.Title>
        {description && <p className="page-intro">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
export function MetricCard({ label, value, caption, icon, tone = 'neutral' }) {
  return (
    <Card className={`metric-card metric-${tone}`}>
      <div className="metric-label">
        {label}
        <span className="metric-icon">{icon}</span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-caption">{caption}</div>
    </Card>
  );
}
export function SectionHeading({ eyebrow, title, action }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <Typography.Title level={2}>{title}</Typography.Title>
      </div>
      {action}
    </div>
  );
}
export function EmptyPanel({ title, description, action }) {
  return (
    <div className="empty-panel">
      <span className="empty-symbol" aria-hidden="true">
        <ArrowRightOutlined />
      </span>
      <Typography.Title level={3}>{title}</Typography.Title>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function RetryButton({ onClick }) {
  return <Button onClick={onClick}>Try again</Button>;
}
