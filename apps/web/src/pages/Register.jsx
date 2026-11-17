import { useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Form } from 'antd';
import { api, messageOf } from '../api.js';
import { useAuth } from '../auth/useAuth.js';
import AccountLayout from '../components/AccountLayout.jsx';
import { ContactFields, PasswordFields } from '../components/AccountForm.jsx';

export default function Register() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const lock = useRef(false);
  const mutation = useMutation({
    mutationFn: (values) => api.post('/auth/register', values),
    onSuccess: () =>
      navigate('/login', {
        replace: true,
        state: {
          successMessage:
            'Your company workspace is ready. Sign in with your new account.',
        },
      }),
    onSettled: () => {
      lock.current = false;
    },
  });
  if (user) return <Navigate to="/" replace />;
  return (
    <AccountLayout
      eyebrow="GET STARTED"
      title="Create your company workspace"
      description="Register your business and its first client account."
    >
      {mutation.error && (
        <Alert type="error" showIcon message={messageOf(mutation.error)} />
      )}
      <Form
        layout="vertical"
        onFinish={(values) => {
          if (lock.current) return;
          lock.current = true;
          mutation.mutate(values);
        }}
        disabled={mutation.isPending}
      >
        <ContactFields />
        <PasswordFields />
        <p className="account-policy">
          Email ownership is not verified yet. Use an email address you control.
          Registration creates a separate company workspace and does not grant
          access to an existing business.
        </p>
        <Button
          block
          type="primary"
          htmlType="submit"
          loading={mutation.isPending}
          disabled={mutation.isPending}
        >
          Create workspace
        </Button>
      </Form>
      <p className="account-link">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AccountLayout>
  );
}
