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
  const input = screen.getByLabelText('Attach files, images or videos');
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

it('sends message attachments without trusting visibility fields in file metadata', () => {
  const file = new File(['document'], 'notes.txt', { type: 'text/plain' });
  postRequest('/tickets/ticket-a/comments', {
    message: 'Evidence',
    attachments: [file],
  });
  const [path, body] = api.post.mock.calls[0];
  expect(path).toBe('/tickets/ticket-a/comments');
  expect(JSON.parse(body.get('payload'))).toEqual({ message: 'Evidence' });
  expect(body.getAll('attachments')).toHaveLength(1);
});
it('loads videos only after the user requests a preview', async () => {
  api.get.mockResolvedValue({
    data: new Blob(['video'], { type: 'video/mp4' }),
  });
  const view = render(
    <RequestImages
      ticketId="ticket-a"
      attachments={[{ _id: 'video-a', kind: 'video', name: 'clip.mp4' }]}
    />,
  );
  expect(api.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Preview video/ }));
  expect(
    await screen.findByLabelText('Video attachment clip.mp4'),
  ).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith(
    '/tickets/ticket-a/attachments/video-a',
    expect.objectContaining({ responseType: 'blob' }),
  );
  view.unmount();
});
