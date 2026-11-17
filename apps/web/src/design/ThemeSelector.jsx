import { Select } from 'antd';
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
      <Select
        aria-label="Appearance"
        value={themeId}
        onChange={setTheme}
        options={themeOptions}
        popupMatchSelectWidth={false}
      />
    </div>
  );
}
