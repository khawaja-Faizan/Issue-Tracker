import { afterEach, vi } from 'vitest';
import { message } from 'antd';
import { cleanup, configure } from '@testing-library/react';
afterEach(() => {
  cleanup();
  message.destroy();
});
// Ant Design layout effects can exceed the default one-second DOM wait in CI.
configure({ asyncUtilTimeout: 8000 });
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
window.getComputedStyle = new Proxy(window.getComputedStyle, {
  apply(target, thisArg, args) {
    return Reflect.apply(target, thisArg, [args[0]]);
  },
});
