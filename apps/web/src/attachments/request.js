import { api } from '../api.js';

/** Keep JSON requests compatible; let the browser supply multipart boundaries for attachments. */
export function postRequest(path, values) {
  const { images = [], attachments = [], ...payload } = values;
  const files = [...images, ...attachments];
  if (!files.length) return api.post(path, payload);
  const body = new FormData();
  body.append('payload', JSON.stringify(payload));
  for (const file of files)
    body.append(attachments.length ? 'attachments' : 'images', file);
  return api.post(path, body, { headers: { 'Content-Type': undefined } });
}
