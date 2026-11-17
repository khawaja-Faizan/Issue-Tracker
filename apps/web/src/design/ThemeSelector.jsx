import { Select } from 'antd';
import { BgColorsOutlined } from '@ant-design/icons';
import { themeOptions, useTheme } from './ThemeContext.js';

/** Appearance is a browser preference; it never changes identity or tenant context. */
export default function ThemeSelector({ publicPage = false }) {
  const { themeId, setTheme } = useTheme();
  return (
    <div
      className={
        publicPage ? 'theme-control theme-control-public' : 'theme-control'
      }
    >
      <span className="theme-control-label" aria-hidden="true">
        <BgColorsOutlined /> Appearance
      </span>
      <Select
        aria-label="Appearance"
        value={themeId}
        onChange={setTheme}
        options={themeOptions}
        optionRender={(option) => (
          <span className="theme-option">
            <span
              aria-hidden="true"
              className={`theme-swatch theme-swatch-${option.value}`}
            />
            {option.label}
          </span>
        )}
        popupMatchSelectWidth={false}
      />
    </div>
  );
}
