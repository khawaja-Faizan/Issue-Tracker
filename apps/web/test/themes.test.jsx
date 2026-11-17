import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { useContext } from 'react';
import DesignProvider from '../src/design/DesignProvider.jsx';
import ThemeSelector from '../src/design/ThemeSelector.jsx';
import { useTheme, themeStorageKey } from '../src/design/ThemeContext.js';

function Probe() {
  const { themeId, setTheme } = useTheme();
  const { theme } = useContext(ConfigProvider.ConfigContext);
  return (
    <>
      <output aria-label="Selected theme">{themeId}</output>
      <output aria-label="Motion">{String(theme.token.motion)}</output>
      <button onClick={() => setTheme('dark')}>Use dark</button>
      <ThemeSelector />
    </>
  );
}
const mount = () =>
  render(
    <DesignProvider>
      <Probe />
    </DesignProvider>,
  );
beforeEach(() => localStorage.clear());

describe('appearance preferences', () => {
  it('defaults to Olive and lets the user select and restore Classic', async () => {
    const view = mount();
    expect(screen.getByLabelText('Selected theme').textContent).toBe('olive');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Appearance' }));
    fireEvent.click(await screen.findByText('Classic'));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('classic'),
    );
    expect(localStorage.getItem(themeStorageKey)).toBe('classic');
    view.unmount();
    mount();
    expect(screen.getByLabelText('Selected theme').textContent).toBe('classic');
  });
  it('uses dark native controls and synchronizes changes from another tab', () => {
    localStorage.setItem(themeStorageKey, 'dark');
    mount();
    expect(document.documentElement.style.colorScheme).toBe('dark');
    fireEvent(
      window,
      new StorageEvent('storage', {
        key: themeStorageKey,
        newValue: 'classic',
        storageArea: localStorage,
      }),
    );
    expect(document.documentElement.dataset.theme).toBe('classic');
    expect(document.documentElement.style.colorScheme).toBe('light');
    fireEvent(
      window,
      new StorageEvent('storage', {
        key: themeStorageKey,
        newValue: 'invalid',
        storageArea: localStorage,
      }),
    );
    expect(document.documentElement.dataset.theme).toBe('olive');
  });
  it('keeps selection usable when browser storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    mount();
    fireEvent.click(screen.getByText('Use dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
  it('disables library motion when reduced motion is requested', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    mount();
    expect(screen.getByLabelText('Motion').textContent).toBe('false');
  });
});
