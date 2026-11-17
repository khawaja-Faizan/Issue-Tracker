import { createContext, useContext } from 'react';

export const themeOptions = [
  { value: 'olive', label: 'Olive' },
  { value: 'classic', label: 'Classic' },
  { value: 'dark', label: 'Dark' },
];
export const themeStorageKey = 'zartash.theme';
export const normalizeTheme = (value) =>
  themeOptions.some((option) => option.value === value) ? value : 'olive';
export const ThemeContext = createContext({
  themeId: 'olive',
  setTheme: () => {},
});
export const useTheme = () => useContext(ThemeContext);
