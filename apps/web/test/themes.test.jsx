import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { useContext } from 'react';
import DesignProvider from '../src/design/DesignProvider.jsx';
import ThemeSelector from '../src/design/ThemeSelector.jsx';
import themeBootstrap from '../public/theme-init.js?raw';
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
  it('ignores unrelated/session storage changes and resets after another tab clears preferences', () => {
    localStorage.setItem(themeStorageKey, 'dark');
    mount();
    for (const event of [
      {
        key: 'another.preference',
        newValue: 'classic',
        storageArea: localStorage,
      },
      {
        key: themeStorageKey,
        newValue: 'classic',
        storageArea: sessionStorage,
      },
    ])
      fireEvent(window, new StorageEvent('storage', event));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent(
      window,
      new StorageEvent('storage', {
        key: null,
        newValue: null,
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

describe('theme bootstrap before React mounts', () => {
  const bootstrap = () =>
    new Function('document', 'localStorage', themeBootstrap)(
      document,
      localStorage,
    );
  it.each(['olive', 'classic', 'dark'])(
    'restores %s for the first paint',
    (selected) => {
      localStorage.setItem(themeStorageKey, selected);
      bootstrap();
      expect(document.documentElement.dataset.theme).toBe(selected);
      expect(document.documentElement.style.colorScheme).toBe(
        selected === 'dark' ? 'dark' : 'light',
      );
    },
  );
  it('defaults to Olive for an invalid or inaccessible preference', () => {
    localStorage.setItem(themeStorageKey, 'unknown');
    bootstrap();
    expect(document.documentElement.dataset.theme).toBe('olive');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(bootstrap).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe('olive');
  });
});
