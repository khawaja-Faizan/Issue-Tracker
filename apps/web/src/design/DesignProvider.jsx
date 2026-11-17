import { useEffect, useState } from 'react';
import { ConfigProvider } from 'antd';
import { getTheme } from './theme.js';
import {
  ThemeContext,
  normalizeTheme,
  themeStorageKey,
} from './ThemeContext.js';

/** Disable library motion too: CSS-only overrides can leave popup entrance states unfinished. */
export default function DesignProvider({ children }) {
  const [themeId, setThemeId] = useState(() => {
    try {
      return normalizeTheme(localStorage.getItem(themeStorageKey));
    } catch {
      return 'olive';
    }
  });
  const setTheme = (value) => {
    const selected = normalizeTheme(value);
    setThemeId(selected);
    try {
      localStorage.setItem(themeStorageKey, selected);
    } catch {
      // The current tab still works when storage is blocked or full.
    }
  };
  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    document.documentElement.style.colorScheme =
      themeId === 'dark' ? 'dark' : 'light';
  }, [themeId]);
  useEffect(() => {
    const sync = (event) => {
      if (
        event.storageArea === localStorage &&
        (event.key === themeStorageKey || event.key === null)
      ) {
        setThemeId(normalizeTheme(event.newValue));
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const theme = getTheme(themeId);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return (
    <ThemeContext.Provider value={{ themeId, setTheme }}>
      <ConfigProvider
        theme={{ ...theme, token: { ...theme.token, motion: !reducedMotion } }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
