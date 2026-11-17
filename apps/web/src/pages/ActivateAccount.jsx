import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Form } from 'antd';
import { api, messageOf } from '../api.js';
import AccountLayout from '../components/AccountLayout.jsx';
import { PasswordFields } from '../components/AccountForm.jsx';

export default function ActivateAccount() {
  const location = useLocation();
  const navigate = useNavigate();
  const lock = useRef(false);
  // Keep the token in memory and remove it from the address bar/history immediately.
  const [token] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get('token') || '',
  );
  useEffect(() => {
    if (location.hash) navigate('/activate', { replace: true });
  }, [location.hash, navigate]);
  const mutation = useMutation({
    mutationFn: (values) => api.post('/auth/activate', { ...values, token }),
    onSuccess: () =>
      navigate('/login', {
        replace: true,
        state: {
          successMessage:
            'Your account is active. Sign in with your new password.',
        },
      }),
    onSettled: () => {
      lock.current = false;
    },
  });
  const valid = /^[a-f\d]{64}$/i.test(token);
  return (
    <AccountLayout
      eyebrow="WELCOME TO YOUR WORKSPACE"
      title="Activate your account"
      description="Set your own password to complete your invitation."
    >
      {!valid ? (
        <Alert
          type="error"
          showIcon
          message="This activation link is invalid. Ask your administrator for a new invitation."
        />
      ) : (
        <>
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
            <PasswordFields />
            <p className="account-policy">
              Your invitation is single-use and expires after 24 hours.
              Activating the account does not certify email ownership.
            </p>
            <Button
              block
              type="primary"
              htmlType="submit"
              loading={mutation.isPending}
              disabled={mutation.isPending}
            >
              Activate account
            </Button>
          </Form>
        </>
      )}
      <p className="account-link">
        <Link to="/login">Back to sign in</Link>
      </p>
    </AccountLayout>
  );
}
