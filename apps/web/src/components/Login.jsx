import ThemeSelector from '../design/ThemeSelector.jsx';
import { Link } from 'react-router-dom';
import { useRef, useState } from 'react';
import { Alert, Button, Form, Input } from 'antd';
import {
  ArrowRightOutlined,
  SafetyCertificateOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import { api, messageOf } from '../api.js';

export default function Login({ onLogin, notice }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (values) => {
    // A synchronous lock closes the brief gap before React renders the loading state.
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', values);
      onLogin(data.user);
    } catch (error) {
      setError(messageOf(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="login-page">
      <section className="login-story">
        <a href="/" className="login-brand">
          <span className="brand-mark">
            Z<span className="brand-spark">✦</span>
          </span>
          Zartash
        </a>
        <div className="login-story-content">
          <span className="eyebrow">YOUR SERVICE, CONNECTED</span>
          <h1>
            Good service starts
            <br />
            with clarity.
          </h1>
          <p>
            A considered space for your business to ask, track and move forward.
            One request at a time.
          </p>
          <div className="login-story-rules">
            <span>
              <CheckOutlined /> Every request in one place
            </span>
            <span>
              <CheckOutlined /> Clear updates, shared progress
            </span>
            <span>
              <CheckOutlined /> A workspace for your business
            </span>
          </div>
        </div>
        <div className="login-story-footer">
          <SafetyCertificateOutlined /> Secure access. Thoughtful support.
        </div>
        <div className="login-art" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </section>
      <section className="login-form-area">
        <ThemeSelector publicPage />
        <div className="login-card">
          <span className="eyebrow">ZARTASH SERVICE PORTAL</span>
          <h2>Welcome back.</h2>
          <p className="login-intro">Sign in to your service workspace.</p>
          {notice && <Alert type="success" showIcon message={notice} />}
          {error && <Alert type="error" message={error} showIcon />}
          <Form
            layout="vertical"
            onFinish={submit}
            autoComplete="on"
            disabled={busy}
          >
            <Form.Item
              name="email"
              label="Email address"
              rules={[
                { required: true, message: 'Enter your work email address.' },
                { type: 'email', message: 'Enter a valid email address.' },
              ]}
            >
              <Input
                size="large"
                autoComplete="username"
                placeholder="you@company.com"
              />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, message: 'Enter your password.' }]}
            >
              <Input.Password
                size="large"
                autoComplete="current-password"
                placeholder="Enter your password"
              />
            </Form.Item>
            <Button
              type="primary"
              size="large"
              aria-label="Sign in"
              htmlType="submit"
              block
              loading={busy}
              disabled={busy}
            >
              Sign in <ArrowRightOutlined />
            </Button>
          </Form>
          <p className="account-link">
            New to Zartash?{' '}
            <Link to="/register">Create a company workspace</Link>
          </p>
          <p className="login-help">
            Need access? Contact your Zartash service administrator.
          </p>
          <div className="login-security">
            <SafetyCertificateOutlined /> Your company's requests stay within
            your workspace.
          </div>
        </div>
        <span className="login-copyright">
          Zartash · Client services, thoughtfully connected.
        </span>
      </section>
    </div>
  );
}
