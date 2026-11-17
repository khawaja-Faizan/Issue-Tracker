import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { ConfigProvider } from 'antd';
import { getTheme } from './theme.js';
import {
  ThemeContext,
  normalizeTheme,
  themeStorageKey,
} from './ThemeContext.js';

/** Apply browser appearance without storing account data or changing tenant/session state. */
export default function DesignProvider({ children }) {
  const [themeId, setThemeId] = useState(() => {
    try {
      return normalizeTheme(localStorage.getItem(themeStorageKey));
    } catch {
      return 'olive';
    }
  });
  const setTheme = useCallback((value) => {
    const selected = normalizeTheme(value);
    setThemeId(selected);
    try {
      localStorage.setItem(themeStorageKey, selected);
    } catch {
      // The current tab still works when storage is blocked or full.
    }
  }, []);
  // Update CSS before paint so custom surfaces and Ant Design switch together.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = themeId;
    document.documentElement.style.colorScheme =
      themeId === 'dark' ? 'dark' : 'light';
  }, [themeId]);
  useEffect(() => {
    const sync = (event) => {
      if (event.key !== themeStorageKey && event.key !== null) return;
      try {
        if (event.storageArea === localStorage) {
          setThemeId(normalizeTheme(event.newValue));
        }
      } catch {
        // Access can be revoked while a tab is open; keep its current palette usable.
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const theme = useMemo(() => {
    const palette = getTheme(themeId);
    return { ...palette, token: { ...palette.token, motion: !reducedMotion } };
  }, [themeId, reducedMotion]);
  const context = useMemo(() => ({ themeId, setTheme }), [themeId, setTheme]);
  useEffect(() => {
    // Existing message.success/error calls render outside the React root. Give their
    // portal the same palette instead of leaving white toasts in the dark workspace.
    ConfigProvider.config({
      holderRender: (content) => (
        <ConfigProvider theme={theme}>{content}</ConfigProvider>
      ),
    });
    return () => ConfigProvider.config({ holderRender: undefined });
  }, [theme]);
  return (
    <ThemeContext.Provider value={context}>
      <ConfigProvider theme={theme}>{children}</ConfigProvider>
    </ThemeContext.Provider>
  );
}
