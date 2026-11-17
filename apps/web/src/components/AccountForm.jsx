import { Form, Input } from 'antd';

/** Public forms expose no role/company ID controls; the server independently rejects those fields. */
// Admins call organisations clients; public registration retains its company wording.
export function ContactFields({ entityLabel = 'Company name' }) {
  return (
    <>
      <Form.Item
        name="companyName"
        label={entityLabel}
        rules={[
          {
            required: true,
            whitespace: true,
            min: 2,
            max: 120,
            message: `Enter a ${entityLabel.toLowerCase()} between 2 and 120 characters.`,
          },
        ]}
      >
        <Input autoComplete="organization" placeholder={entityLabel} />
      </Form.Item>
      <Form.Item
        name="name"
        label="Contact person's full name"
        rules={[
          {
            required: true,
            whitespace: true,
            min: 2,
            max: 100,
            message: 'Enter the contact person’s full name.',
          },
        ]}
      >
        <Input autoComplete="name" placeholder="Full name" />
      </Form.Item>
      <Form.Item
        name="email"
        label="Email address"
        rules={[
          {
            required: true,
            type: 'email',
            max: 254,
            message: 'Enter a valid email address.',
          },
        ]}
      >
        <Input autoComplete="email" placeholder="you@company.com" />
      </Form.Item>
    </>
  );
}
export function PasswordFields() {
  return (
    <>
      <Form.Item
        name="password"
        label="Password"
        extra="Use at least 12 characters. Passwords can contain up to 72 UTF-8 bytes."
        rules={[
          {
            required: true,
            min: 12,
            max: 72,
            message: 'Use between 12 and 72 characters.',
          },
          {
            validator: (_rule, value) =>
              !value || new TextEncoder().encode(value).length <= 72
                ? Promise.resolve()
                : Promise.reject(new Error('Password exceeds 72 UTF-8 bytes.')),
          },
        ]}
      >
        <Input.Password
          autoComplete="new-password"
          placeholder="Create a strong password"
        />
      </Form.Item>
      <Form.Item
        name="confirmPassword"
        label="Confirm password"
        dependencies={['password']}
        rules={[
          { required: true, message: 'Confirm your password.' },
          ({ getFieldValue }) => ({
            validator: (_rule, value) =>
              !value || value === getFieldValue('password')
                ? Promise.resolve()
                : Promise.reject(new Error('Passwords do not match.')),
          }),
        ]}
      >
        <Input.Password
          autoComplete="new-password"
          placeholder="Enter the password again"
        />
      </Form.Item>
    </>
  );
}
