import ThemeSelector from '../design/ThemeSelector.jsx';
import { Link } from 'react-router-dom';
import { SafetyCertificateOutlined } from '@ant-design/icons';
export default function AccountLayout({
  eyebrow,
  title,
  description,
  children,
}) {
  return (
    <div className="account-page">
      <aside className="account-story">
        <Link className="login-brand" to="/login">
          <span className="brand-mark">
            Z<span className="brand-spark">✦</span>
          </span>
          Zartash
        </Link>
        <div>
          <span className="eyebrow">A WORKSPACE FOR YOUR BUSINESS</span>
          <h1>
            Clear requests.
            <br />
            Connected people.
          </h1>
          <p>
            Bring your team’s service conversations together, from the first
            question to the final resolution.
          </p>
        </div>
        <span>
          <SafetyCertificateOutlined /> Your company has its own private
          workspace.
        </span>
      </aside>
      <section className="account-content">
        <ThemeSelector publicPage />
        <div className="account-form">
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          <p className="account-intro">{description}</p>
          {children}
        </div>
      </section>
    </div>
  );
}
