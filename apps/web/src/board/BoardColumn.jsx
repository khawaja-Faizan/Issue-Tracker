import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Skeleton } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { api } from '../api.js';
import { Failure, statusLabels } from '../components/shared.jsx';
import BoardCard from './BoardCard.jsx';

/** Page each status independently so a busy client never silently loses older cards. */
export default function BoardColumn({
  companyId,
  status,
  archived,
  filters = {},
  dragging,
  onDrop,
  onCreate,
  ...cardProps
}) {
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
  const suffix = params.size ? `&${params}` : '';
  const query = useInfiniteQuery({
    queryKey: ['board', companyId, archived, status, filters],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) =>
      (
        await api.get(
          `/companies/${companyId}/tickets?status=${status}&archived=${archived}&page=${pageParam}${suffix}`,
          { signal },
        )
      ).data,
    getNextPageParam: (last) =>
      last.page < last.pages ? last.page + 1 : undefined,
    refetchInterval: 30000,
  });
  const cards = [
    ...new Map(
      (query.data?.pages || [])
        .flatMap((page) => page.tickets)
        .map((ticket) => [ticket._id, ticket]),
    ).values(),
  ];
  const droppable =
    !archived && dragging && dragging.status !== status && !cardProps.pending;
  return (
    <section
      className={`board-column board-column-${status}${droppable ? ' board-column-droppable' : ''}`}
      aria-label={`${statusLabels[status]} requests`}
      onDragOver={(event) => {
        if (droppable) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (droppable) onDrop(status);
      }}
    >
      <div className="board-column-heading">
        <h2>
          <span className={`board-status-dot board-status-${status}`} />
          {statusLabels[status]}
        </h2>
        <span aria-label={`${query.data?.pages[0]?.total ?? 0} requests`}>
          {query.data?.pages[0]?.total ?? 0}
        </span>
      </div>
      {!archived && (
        <Button
          block
          type="text"
          className="board-create"
          aria-label="Create request"
          icon={<PlusOutlined />}
          disabled={cardProps.pending}
          onClick={() => onCreate(status)}
        >
          Create request
        </Button>
      )}
      {query.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : (
        <>
          {query.isError && (
            <Failure error={query.error} onRetry={() => query.refetch()} />
          )}
          {!query.isError && !cards.length && (
            <p className="board-empty">
              {archived
                ? 'No archived requests.'
                : 'No requests in this status.'}
            </p>
          )}
          <div className="board-cards">
            {cards.map((ticket) => (
              <BoardCard
                key={ticket._id}
                ticket={ticket}
                archived={archived}
                {...cardProps}
              />
            ))}
          </div>
          {query.hasNextPage && (
            <Button
              block
              onClick={() => query.fetchNextPage()}
              loading={query.isFetchingNextPage}
              disabled={query.isFetchingNextPage}
            >
              Load more {statusLabels[status].toLowerCase()} requests
            </Button>
          )}
        </>
      )}
    </section>
  );
}
