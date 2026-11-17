import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DesignProvider from '../src/design/DesignProvider.jsx';
import Settings from '../src/pages/Settings.jsx';
import { themeStorageKey } from '../src/design/ThemeContext.js';

const mount = () =>
  render(
    <DesignProvider>
      <Settings />
    </DesignProvider>,
  );
beforeEach(() => localStorage.clear());

describe('Settings appearance previews', () => {
  it('previews a candidate without changing the live theme or saved preference', () => {
    mount();
    expect(
      screen.getByRole('heading', { name: 'Theme', level: 2 }),
    ).toBeTruthy();
    expect(
      screen.getByRole('navigation', { name: 'Settings sections' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Preview Dark theme' }));
    expect(
      screen.getByRole('figure', { name: 'Dark theme preview' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Preview Dark theme' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.documentElement.dataset.theme).toBe('olive');
    expect(localStorage.getItem(themeStorageKey)).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Apply to update');
  });
  it('applies and restores the selected appearance after remounting', () => {
    const view = mount();
    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Classic theme' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Apply theme' }));
    expect(document.documentElement.dataset.theme).toBe('classic');
    expect(localStorage.getItem(themeStorageKey)).toBe('classic');
    expect(screen.getByRole('button', { name: 'Apply theme' }).disabled).toBe(
      true,
    );
    view.unmount();
    mount();
    expect(
      screen.getByRole('figure', { name: 'Classic theme preview' }),
    ).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(
      'Classic is your current appearance.',
    );
  });
  it('cancels a draft and leaves the applied theme unchanged', () => {
    localStorage.setItem(themeStorageKey, 'dark');
    mount();
    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Olive theme' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('figure', { name: 'Dark theme preview' }),
    ).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(themeStorageKey)).toBe('dark');
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
});
