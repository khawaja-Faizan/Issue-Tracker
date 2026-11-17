import { useEffect, useState } from 'react';
import { Button, Card } from 'antd';
import {
  BgColorsOutlined,
  CheckCircleFilled,
  CheckOutlined,
} from '@ant-design/icons';
import { PageHeader } from '../design/primitives.jsx';
import { themeOptions, useTheme } from '../design/ThemeContext.js';
import { themePalettes } from '../design/theme.js';

const descriptions = {
  olive: 'Warm neutrals and the original evergreen accent.',
  classic: 'Crisp white surfaces with blue and navy accents.',
  dark: 'Deep surfaces with soft text and teal accents.',
};

const previewStyle = (themeId) =>
  Object.fromEntries(
    [
      'canvas',
      'surface',
      'text',
      'muted',
      'border',
      'tint',
      'ink',
      'primary',
    ].map((key) => [`--preview-${key}`, themePalettes[themeId][key]]),
  );

/** An isolated miniature uses the candidate palette without changing the live workspace. */
function AppearancePreview({ themeId }) {
  const label = themeOptions.find((option) => option.value === themeId).label;
  return (
    <figure
      className="appearance-preview"
      style={previewStyle(themeId)}
      aria-label={`${label} theme preview`}
    >
      <div className="preview-workspace" aria-hidden="true">
        <div className="preview-sidebar">
          <strong>
            Z<span>✦</span>
          </strong>
          <i />
          <i />
          <i />
        </div>
        <div className="preview-main">
          <div className="preview-topbar">
            <strong>Zartash workspace</strong>
            <span className="preview-avatar">Z</span>
          </div>
          <div className="preview-content">
            <span className="preview-eyebrow">SERVICE OVERVIEW</span>
            <strong className="preview-heading">
              A clearer view of your requests.
            </strong>
            <div className="preview-metrics">
              <div>
                <span>Requests</span>
                <i />
              </div>
              <div>
                <span>Progress</span>
                <i />
              </div>
            </div>
            <div className="preview-request">
              <span className="preview-request-icon">
                <CheckOutlined />
              </span>
              <div>
                <strong>Sample service request</strong>
                <span>Updates and conversations in one place.</span>
              </div>
            </div>
            <span className="preview-action">View request →</span>
          </div>
        </div>
      </div>
      <figcaption>
        {label} preview · Illustrative layout, not live request data.
      </figcaption>
    </figure>
  );
}

/** Keep draft selection local until Apply; appearance never changes session or company scope. */
export default function Settings() {
  const { themeId, setTheme } = useTheme();
  const [draftTheme, setDraftTheme] = useState(themeId);
  useEffect(() => setDraftTheme(themeId), [themeId]);
  const label = themeOptions.find(
    (option) => option.value === draftTheme,
  ).label;
  const changed = draftTheme !== themeId;
  return (
    <>
      <PageHeader
        eyebrow="YOUR WORKSPACE"
        title="Settings"
        description="Make the workspace feel right for you."
      />
      <div className="settings-layout">
        <nav className="settings-navigation" aria-label="Settings sections">
          <span className="eyebrow">PREFERENCES</span>
          <a href="#theme" aria-current="page">
            <BgColorsOutlined /> Theme
          </a>
        </nav>
        <Card className="appearance-settings" id="theme">
          <h2>Theme</h2>
          <p className="settings-description">
            Choose a theme and preview it before applying. Your preference is
            saved in this browser.
          </p>
          <div
            className="theme-choices"
            role="group"
            aria-label="Theme choices"
          >
            {themeOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                className={`theme-choice${draftTheme === option.value ? ' theme-choice-selected' : ''}`}
                aria-pressed={draftTheme === option.value}
                aria-label={`Preview ${option.label} theme`}
                onClick={() => setDraftTheme(option.value)}
              >
                <span
                  className="theme-choice-sample"
                  style={previewStyle(option.value)}
                  aria-hidden="true"
                >
                  <i />
                  <span>
                    <i />
                    <i />
                  </span>
                </span>
                <span className="theme-choice-name">
                  {option.label}
                  {draftTheme === option.value && (
                    <CheckCircleFilled aria-hidden="true" />
                  )}
                </span>
                <span className="theme-choice-description">
                  {descriptions[option.value]}
                </span>
                <span className="theme-choice-current">
                  {themeId === option.value
                    ? 'Currently applied'
                    : 'Preview theme'}
                </span>
              </button>
            ))}
          </div>
          <div className="settings-preview-heading">
            <h3>Workspace preview</h3>
            <span>{label}</span>
          </div>
          <AppearancePreview themeId={draftTheme} />
          <div className="settings-appearance-footer">
            <p role="status" aria-live="polite">
              {changed
                ? `${label} preview. Apply to update your workspace.`
                : `${label} is your current appearance.`}
            </p>
            <div className="settings-appearance-actions">
              {changed && (
                <Button onClick={() => setDraftTheme(themeId)}>Cancel</Button>
              )}
              <Button
                type="primary"
                disabled={!changed}
                onClick={() => setTheme(draftTheme)}
              >
                Apply theme
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
