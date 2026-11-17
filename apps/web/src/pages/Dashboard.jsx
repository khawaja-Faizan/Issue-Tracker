import { Link } from 'react-router-dom';
import { Button } from 'antd';
import {
  PlusOutlined,
  ArrowRightOutlined,
  InboxOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useApi, Loading, Failure } from '../components/shared.jsx';
import {
  PageHeader,
  MetricCard,
  SectionHeading,
  EmptyPanel,
} from '../design/primitives.jsx';
import { useBusiness, scopedPath } from '../business/useBusiness.js';
import {
  StatusChart,
  PriorityChart,
  BusinessChart,
} from '../components/DashboardCharts.jsx';
import TicketTable from '../components/TicketTable.jsx';

/** Counts, charts and recent tickets share the selected business in both URL and cache key. */
export default function Dashboard({ user }) {
  const admin = user.role === 'platform_admin';
  const { organisationId, businessName } = useBusiness();
  const { data, isLoading, error, refetch } = useApi(
    ['dashboard', organisationId],
    scopedPath('/dashboard', organisationId),
  );
  const {
    data: list,
    isLoading: listLoading,
    error: listError,
    refetch: refetchList,
  } = useApi(
    ['recent', organisationId],
    scopedPath('/tickets', organisationId, { page: 1 }),
  );
  if (isLoading) return <Loading />;
  if (error) return <Failure error={error} onRetry={refetch} />;
  const counts = data.byStatus;
  const priority = data.byPriority || { low: 0, medium: 0, high: 0, urgent: 0 };
  const createAction = (
    <Link to="/tickets/new">
      <Button type="primary" icon={<PlusOutlined />}>
        Create request
      </Button>
    </Link>
  );
  return (
    <>
      <PageHeader
        eyebrow={admin ? 'SERVICE OPERATIONS' : 'YOUR SERVICE WORKSPACE'}
        title={admin ? 'Service overview' : 'Your service overview'}
        description={
          admin
            ? `A clear view of ${organisationId ? businessName : 'every client you support'}.`
            : 'A little clarity for everything you need. Track requests and keep work moving.'
        }
        actions={
          admin ? (
            <Link to="/tickets">
              <Button icon={<ArrowRightOutlined />}>Manage requests</Button>
            </Link>
          ) : (
            createAction
          )
        }
      />
      <div className="metrics-grid">
        <MetricCard
          label="Total requests"
          value={data.total}
          caption={
            admin
              ? organisationId
                ? businessName
                : 'Across all clients'
              : 'Across your company'
          }
          icon={<InboxOutlined />}
        />
        <MetricCard
          label="Open"
          value={counts.open}
          caption="Ready for the next step"
          icon={<ClockCircleOutlined />}
          tone="blue"
        />
        <MetricCard
          label="In progress"
          value={counts.in_progress}
          caption="Work is moving forward"
          icon={<SyncOutlined />}
          tone="amber"
        />
        <MetricCard
          label="Resolved"
          value={counts.resolved}
          caption="Solutions delivered"
          icon={<CheckCircleOutlined />}
          tone="green"
        />
      </div>
      <div className="workspace-insight">
        <span className="insight-icon">
          <InboxOutlined />
        </span>
        <div>
          <strong>
            {data.total
              ? `${counts.open + counts.in_progress} active request${counts.open + counts.in_progress === 1 ? '' : 's'}`
              : 'A fresh start for better service'}
          </strong>
          <span>
            {data.total
              ? `${counts.closed} closed · ${priority.urgent || 0} marked urgent. Counts reflect the current ${admin ? 'client context' : 'company'}.`
              : admin
                ? 'Requests appear when clients submit them.'
                : 'Create your first request to start building a clear service history.'}
          </span>
        </div>
        <Link to={admin ? '/tickets' : '/tickets/new'}>
          {admin ? 'Explore queue' : 'Start a request'} <ArrowRightOutlined />
        </Link>
      </div>
      <div className="charts-grid">
        <StatusChart counts={counts} total={data.total} />
        <PriorityChart counts={priority} total={data.total} />
      </div>
      {admin && !organisationId && (
        <BusinessChart businesses={data.byBusiness} />
      )}
      <SectionHeading
        eyebrow="THE LATEST"
        title="Recent requests"
        action={
          <Link className="text-link" to="/tickets">
            View all requests <ArrowRightOutlined />
          </Link>
        }
      />
      {listError ? (
        <Failure error={listError} onRetry={refetchList} />
      ) : !listLoading && !list?.tickets.length ? (
        <div className="surface">
          <EmptyPanel
            title={
              admin
                ? 'No requests in this context'
                : 'Your next request starts here'
            }
            description={
              admin
                ? 'There are no requests in this client context yet.'
                : 'Tell us what you need. Every update will be kept together in one place.'
            }
            action={!admin && createAction}
          />
        </div>
      ) : (
        <TicketTable
          tickets={(list?.tickets || []).slice(0, 5)}
          loading={listLoading}
          admin={admin}
        />
      )}
    </>
  );
}
