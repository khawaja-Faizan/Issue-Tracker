import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Drawer, Pagination, Tag, message } from 'antd';
import {
  BellOutlined,
  CheckOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { io } from 'socket.io-client';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { api, messageOf } from '../api.js';
import { Failure, Loading } from '../components/shared.jsx';
import { EmptyPanel } from '../design/primitives.jsx';
dayjs.extend(relativeTime);

/** Socket messages only invalidate persisted data; IDs and counts always come from the API. */
export default function NotificationBell({ user }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [connection, setConnection] = useState('connecting');
  const [arrived, setArrived] = useState(false);
  const timer = useRef();
  const scroll = useRef();
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [page, open]);
  const key = ['notifications', user.id, page];
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      (await api.get(`/notifications?page=${page}`, { signal })).data,
    refetchInterval: 30000,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
  useEffect(() => {
    const base = new URL(
      api.defaults?.baseURL || '/api',
      window.location.origin,
    );
    const socket = io(base.origin, {
      path: import.meta.env.VITE_SOCKET_PATH || '/socket.io',
      withCredentials: true,
    });
    const onConnect = () => {
      setConnection('connected');
      queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
    };
    const onCreated = (notification) => {
      if (notification?.ticketId)
        queryClient.invalidateQueries({
          queryKey: ['ticket', notification.ticketId],
        });
      setArrived(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setArrived(false), 1800);
      queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
      for (const query of [
        'dashboard',
        'recent',
        'tickets',
        'board',
        'companies',
      ])
        queryClient.invalidateQueries({ queryKey: [query] });
    };
    const onChanged = () =>
      queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
    const onDisconnect = () => setConnection('reconnecting');
    socket.on('connect', onConnect);
    socket.on('notification:created', onCreated);
    socket.on('notifications:changed', onChanged);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    return () => {
      clearTimeout(timer.current);
      socket.off('connect', onConnect);
      socket.off('notification:created', onCreated);
      socket.off('notifications:changed', onChanged);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.disconnect();
    };
  }, [queryClient, user.id]);
  const read = useMutation({
    mutationFn: (notification) =>
      api.patch(`/notifications/${notification._id}/read`, {}),
    onSuccess: (_result, notification) => {
      refresh();
      setOpen(false);
      navigate(`/tickets/${notification.ticketId}`);
    },
    onError: (error) => message.error(messageOf(error)),
  });
  const all = useMutation({
    mutationFn: () => api.patch('/notifications/read-all', {}),
    onSuccess: refresh,
    onError: (error) => message.error(messageOf(error)),
  });
  return (
    <>
      <Badge count={data?.unreadCount || 0} size="small" overflowCount={99}>
        <Button
          type="text"
          className={`notification-bell ${arrived ? 'notification-arrived' : ''}`}
          aria-label={`Notifications, ${data?.unreadCount || 0} unread`}
          icon={<BellOutlined />}
          onClick={() => {
            setOpen(true);
            refetch();
          }}
        />
      </Badge>
      <Drawer
        className="notifications-drawer"
        title="Notifications"
        open={open}
        onClose={() => setOpen(false)}
        width={430}
      >
        <div className="notification-toolbar">
          <span>{data?.unreadCount || 0} unread</span>
          <Button
            type="text"
            size="small"
            icon={<CheckOutlined />}
            disabled={!data?.unreadCount || all.isPending}
            loading={all.isPending}
            onClick={() => all.mutate()}
          >
            Mark all as read
          </Button>
        </div>
        {connection !== 'connected' && (
          <p className="notification-connection" role="status">
            {connection === 'connecting'
              ? 'Connecting to live updates…'
              : 'Live connection interrupted. Updates refresh automatically while reconnecting.'}
          </p>
        )}
        <div
          className="notification-scroll"
          ref={scroll}
          role="region"
          aria-label="Notification list"
          tabIndex={0}
        >
          {error ? (
            <Failure error={error} onRetry={refetch} />
          ) : isLoading ? (
            <Loading />
          ) : data?.notifications?.length ? (
            <div className="notification-list">
              {data.notifications.map((notification) => (
                <button
                  className={`notification-item ${notification.readAt ? '' : 'notification-unread'}`}
                  key={notification._id}
                  disabled={read.isPending}
                  onClick={() => read.mutate(notification)}
                >
                  <span className="notification-type">
                    {{
                      ticket_created: 'NEW REQUEST',
                      client_comment: 'CLIENT COMMENT',
                      admin_reply: 'ADMIN RESPONSE',
                      status_changed: 'STATUS UPDATED',
                    }[notification.type] || 'REQUEST UPDATE'}
                    {!notification.readAt && <Tag color="green">Unread</Tag>}
                  </span>
                  <strong>{notification.ticketTitle}</strong>
                  <span>{notification.companyName}</span>
                  <span className="notification-meta">
                    <time
                      title={dayjs(notification.createdAt).format(
                        'DD MMM YYYY, HH:mm',
                      )}
                    >
                      {dayjs(notification.createdAt).fromNow()}
                    </time>
                    <ArrowRightOutlined />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyPanel
              title="You're all caught up"
              description={
                user.role === 'platform_admin'
                  ? 'New client requests and comments will appear here, even when you were offline.'
                  : 'New requests, admin responses and status updates for your company will appear here.'
              }
            />
          )}
        </div>
        <Pagination
          size="small"
          current={page}
          total={data?.total || 0}
          pageSize={20}
          showSizeChanger={false}
          onChange={setPage}
          hideOnSinglePage
        />
      </Drawer>
    </>
  );
}
