import { useEffect, useState } from 'react';
import { Card, Image, Spin } from 'antd';
import { api } from '../api.js';
import { Failure } from '../components/shared.jsx';
import { useImageUrl } from './useImageUrl.js';

function RequestImage({ ticketId, image }) {
  const [blob, setBlob] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const url = useImageUrl(blob);
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setBlob(null);
    api
      .get(`/tickets/${ticketId}/images/${image._id}`, {
        responseType: 'blob',
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setBlob(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error);
      });
    return () => controller.abort();
  }, [ticketId, image._id, attempt]);
  return (
    <div className="request-image">
      {error ? (
        <Failure
          error={error}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : url ? (
        <Image
          src={url}
          alt={`Request attachment ${image.name}`}
          width="100%"
        />
      ) : (
        <Spin aria-label="Loading attachment" />
      )}
      <span>{image.name}</span>
    </div>
  );
}

/** Binary reads use the same authenticated Axios client and server tenant guard as ticket details. */
export default function RequestImages({ ticketId, images = [] }) {
  if (!images.length) return null;
  return (
    <Card className="detail-card" title={`Attached images (${images.length})`}>
      <div className="request-images">
        <Image.PreviewGroup>
          {images.map((image) => (
            <RequestImage key={image._id} ticketId={ticketId} image={image} />
          ))}
        </Image.PreviewGroup>
      </div>
    </Card>
  );
}
