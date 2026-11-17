import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import ImagePicker from '../src/attachments/ImagePicker.jsx';
import RequestImages from '../src/attachments/RequestImages.jsx';
import { postRequest } from '../src/attachments/request.js';
import { api } from '../src/api.js';
vi.mock('../src/api.js', () => ({
  api: { get: vi.fn(), post: vi.fn() },
  messageOf: (error) => error.message,
}));
const revoke = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  const NativeURL = window.URL;
  vi.stubGlobal(
    'URL',
    class extends NativeURL {
      static createObjectURL() {
        return 'blob:test-image';
      }
      static revokeObjectURL(url) {
        revoke(url);
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());
function Picker() {
  const [files, setFiles] = useState([]);
  return <ImagePicker value={files} onChange={setFiles} />;
}
it('selects/removes image previews and rejects unsupported files', async () => {
  const view = render(<Picker />);
  const input = screen.getByLabelText('Attach images');
  const file = new File(['image'], 'capture.png', { type: 'image/png' });
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByRole('img', { name: 'capture.png' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove capture.png' }));
  expect(screen.queryByRole('img')).toBeNull();
  expect(revoke).toHaveBeenCalledWith('blob:test-image');
  fireEvent.change(input, {
    target: {
      files: [new File(['svg'], 'bad.svg', { type: 'image/svg+xml' })],
    },
  });
  expect(screen.getByRole('alert').textContent).toContain(
    'Use JPEG, PNG or WebP',
  );
  view.unmount();
});
it('sends multipart only for selected images and preserves JSON-only creation', () => {
  const payload = { title: 'Image request', description: 'Please review.' };
  postRequest('/tickets', payload);
  expect(api.post).toHaveBeenLastCalledWith('/tickets', payload);
  const file = new File(['image'], 'capture.png', { type: 'image/png' });
  postRequest('/tickets', { ...payload, images: [file] });
  const [path, body, options] = api.post.mock.calls[1];
  expect(path).toBe('/tickets');
  expect(JSON.parse(body.get('payload'))).toEqual(payload);
  expect(body.getAll('images')).toHaveLength(1);
  expect(options.headers['Content-Type']).toBeUndefined();
});
it('loads authenticated attachment blobs and revokes the preview on unmount', async () => {
  api.get.mockResolvedValue({
    data: new Blob(['image'], { type: 'image/webp' }),
  });
  const view = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <RequestImages
        ticketId="ticket-a"
        images={[{ _id: 'image-a', name: 'image-1.webp' }]}
      />
    </ConfigProvider>,
  );
  expect(
    await screen.findByRole('img', { name: 'Request attachment image-1.webp' }),
  ).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith(
    '/tickets/ticket-a/images/image-a',
    expect.objectContaining({
      responseType: 'blob',
      signal: expect.anything(),
    }),
  );
  view.unmount();
  expect(revoke).toHaveBeenCalledWith('blob:test-image');
});
