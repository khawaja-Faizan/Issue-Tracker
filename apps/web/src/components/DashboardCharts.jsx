import { Card } from 'antd';
import { EmptyPanel } from '../design/primitives.jsx';
import {
  statusLabels,
  priorityLabels,
  statusColors,
  priorityColors,
} from './shared.jsx';

/** SVG charts retain text/count equivalents so color and pointer tooltips are never required. */
export function StatusChart({ counts, total }) {
  let offset = 0;
  const circumference = 2 * Math.PI * 56;
  return (
    <Card
      className="chart-card"
      title="Requests by status"
      extra={<span className="panel-kicker">CURRENT DISTRIBUTION</span>}
    >
      {!total ? (
        <EmptyPanel
          title="No status data yet"
          description="Your request mix will appear here."
        />
      ) : (
        <div className="donut-layout">
          <div className="donut-chart">
            <svg
              viewBox="0 0 144 144"
              role="img"
              aria-label={`Status distribution for ${total} requests`}
            >
              <circle
                cx="72"
                cy="72"
                r="56"
                fill="none"
                stroke="var(--border)"
                strokeWidth="14"
              />
              {Object.entries(statusLabels).map(([key, label]) => {
                const length = ((counts[key] || 0) / total) * circumference;
                const position = offset;
                offset += length;
                return (
                  <circle
                    key={key}
                    cx="72"
                    cy="72"
                    r="56"
                    fill="none"
                    stroke={statusColors[key]}
                    strokeWidth="14"
                    strokeDasharray={`${Math.max(0, length - 2)} ${circumference}`}
                    strokeDashoffset={-position}
                    transform="rotate(-90 72 72)"
                  >
                    <title>
                      {label}: {counts[key] || 0}
                    </title>
                  </circle>
                );
              })}
            </svg>
            <div className="donut-total">
              <strong>{total}</strong>
              <span>requests</span>
            </div>
          </div>
          <div className="chart-legend">
            {Object.entries(statusLabels).map(([key, label]) => (
              <div key={key}>
                <span>
                  <i style={{ background: statusColors[key] }} />
                  {label}
                </span>
                <strong>{counts[key] || 0}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
export function PriorityChart({ counts, total }) {
  const maximum = Math.max(1, ...Object.values(counts));
  return (
    <Card
      className="chart-card"
      title="Requests by priority"
      extra={<span className="panel-kicker">WORKLOAD MIX</span>}
    >
      {!total ? (
        <EmptyPanel
          title="No priority data yet"
          description="Priorities will appear as requests arrive."
        />
      ) : (
        <div className="bar-chart">
          {['urgent', 'high', 'medium', 'low'].map((key) => (
            <div className="bar-row" key={key}>
              <div className="bar-label">
                <span>{priorityLabels[key]}</span>
                <strong>{counts[key] || 0}</strong>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${((counts[key] || 0) / maximum) * 100}%`,
                    background: priorityColors[key],
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
export function BusinessChart({ businesses = [] }) {
  const maximum = Math.max(1, ...businesses.map((company) => company.count));
  return (
    <Card
      className="business-chart"
      title="Requests by client"
      extra={<span className="panel-kicker">ACROSS YOUR PORTFOLIO</span>}
    >
      {!businesses.length ? (
        <EmptyPanel
          title="No client activity yet"
          description="Clients appear here once they have requests."
        />
      ) : (
        <div className="business-bars">
          {businesses.map((company) => (
            <div className="business-bar-row" key={company._id}>
              <span className="business-avatar">
                {company.name.slice(0, 1)}
              </span>
              <span className="business-bar-name">{company.name}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${(company.count / maximum) * 100}%` }}
                />
              </div>
              <strong>{company.count}</strong>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
