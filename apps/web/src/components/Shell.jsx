import ThemeSelector from '../design/ThemeSelector.jsx';
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Avatar, Breadcrumb, Button, Drawer, Dropdown, Menu } from 'antd';
import {
  AppstoreOutlined,
  BankOutlined,
  UnorderedListOutlined,
  PlusOutlined,
  LogoutOutlined,
  MenuOutlined,
  DownOutlined,
  SafetyCertificateOutlined,
  ArrowRightOutlined,
  UserOutlined,
} from '@ant-design/icons';
import NotificationBell from '../notifications/NotificationBell.jsx';
import BusinessSelector from './BusinessSelector.jsx';

/** Keep navigation available on small screens through an explicitly labelled drawer. */
export default function Shell({ user, onLogout, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const admin = user.role === 'platform_admin';
  const selected =
    location.pathname === '/tickets/new'
      ? '/tickets/new'
      : location.pathname === '/companies'
        ? '/companies'
        : location.pathname.startsWith('/tickets')
          ? '/tickets'
          : '/';
  const items = [
    { key: '/', icon: <AppstoreOutlined />, label: 'Overview' },
    {
      key: '/tickets',
      icon: <UnorderedListOutlined />,
      label: admin ? 'All requests' : 'Company requests',
    },
    ...(admin
      ? [{ key: '/companies', icon: <BankOutlined />, label: 'Clients' }]
      : []),
    ...(!admin
      ? [
          {
            key: '/tickets/new',
            icon: <PlusOutlined />,
            label: 'Create request',
          },
        ]
      : []),
  ];
  const crumbs = [{ title: <Link to="/">Workspace</Link> }];
  if (location.pathname === '/companies') crumbs.push({ title: 'Clients' });
  if (location.pathname.startsWith('/tickets'))
    crumbs.push({ title: <Link to="/tickets">Requests</Link> });
  if (location.pathname === '/tickets/new')
    crumbs.push({ title: 'Create request' });
  else if (location.pathname.startsWith('/tickets/'))
    crumbs.push({ title: 'Request details' });
  else if (location.pathname === '/') crumbs.push({ title: 'Overview' });
  const navigation = (
    <>
      <Link to="/" className="sidebar-brand" aria-label="Zartash home">
        <span className="brand-mark">
          Z<span className="brand-spark">✦</span>
        </span>
        <span>
          Zartash<span className="brand-subtitle">SERVICE WORKSPACE</span>
        </span>
      </Link>
      <div className="workspace-label">
        {admin ? 'PLATFORM' : 'CLIENT'} WORKSPACE
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[selected]}
        items={items}
        onClick={({ key }) => {
          navigate(key);
          setMobileOpen(false);
        }}
      />
      <div className="sidebar-note">
        <span className="sidebar-note-icon">
          <SafetyCertificateOutlined />
        </span>
        <strong>A clearer path to resolution.</strong>
        <p>
          {admin
            ? 'One workspace for every client you support.'
            : 'Your requests, updates and conversations in one place.'}
        </p>
        <span className="note-caption">
          ZARTASH CLIENT SERVICES <ArrowRightOutlined />
        </span>
      </div>
      <div className="sidebar-footer">
        <Avatar size={34}>{user.name.slice(0, 1)}</Avatar>
        <div className="sidebar-user">
          <strong>{user.name}</strong>
          <span>{admin ? 'Platform administrator' : 'Client member'}</span>
        </div>
        <Button
          type="text"
          className="sidebar-logout"
          aria-label="Sign out"
          icon={<LogoutOutlined />}
          onClick={onLogout}
        />
      </div>
    </>
  );
  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Main navigation">
        {navigation}
      </aside>
      <Drawer
        title="Workspace navigation"
        placement="left"
        width={272}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        className="navigation-drawer"
      >
        <div className="drawer-sidebar">{navigation}</div>
      </Drawer>
      <div className="workspace-main">
        <header className="topbar">
          <div className="header-navigation">
            <Button
              className="mobile-menu"
              type="text"
              aria-label="Open navigation"
              icon={<MenuOutlined />}
              onClick={() => setMobileOpen(true)}
            />
            <Breadcrumb items={crumbs} />
          </div>
          <div className="header-tools">
            {admin ? (
              <BusinessSelector />
            ) : (
              <span className="secure-label">
                <SafetyCertificateOutlined /> Client workspace
              </span>
            )}
            {admin && <NotificationBell user={user} />}
            <ThemeSelector />
            <span className="header-divider" />
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'identity',
                    label: (
                      <div>
                        <strong>{user.name}</strong>
                        <div className="profile-email">{user.email}</div>
                      </div>
                    ),
                    disabled: true,
                  },
                  { type: 'divider' },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Sign out',
                  },
                ],
                onClick: ({ key }) => {
                  if (key === 'logout') onLogout();
                },
              }}
            >
              <Button
                type="text"
                className="profile-trigger"
                aria-label="Open profile menu"
              >
                <Avatar size={30} icon={<UserOutlined />} />
                <span>{user.name.split(' ')[0]}</span>
                <DownOutlined />
              </Button>
            </Dropdown>
          </div>
        </header>
        <main id="main-content" className="page-content">
          <div key={location.pathname} className="page-enter">
            {children}
          </div>
          <footer className="workspace-footer">
            <span>Thoughtful service. Clear progress.</span>
            <span>Zartash Service Portal</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
