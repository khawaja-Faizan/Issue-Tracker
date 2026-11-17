import { api } from '../api.js';

/** Keep JSON requests compatible; let the browser supply multipart boundaries for images. */
export function postRequest(path, values) {
  const { images = [], ...payload } = values;
  if (!images.length) return api.post(path, payload);
  const body = new FormData();
  body.append('payload', JSON.stringify(payload));
  for (const image of images) body.append('images', image);
  return api.post(path, body, { headers: { 'Content-Type': undefined } });
}
