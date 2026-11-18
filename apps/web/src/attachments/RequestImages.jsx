import { useEffect, useState } from 'react';
import { Button, Card, Image, Spin } from 'antd';
import { FileOutlined, VideoCameraOutlined } from '@ant-design/icons';
import { api } from '../api.js';
import { Failure } from '../components/shared.jsx';
import { useImageUrl } from './useImageUrl.js';

function download(url, name) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}

/** Videos/documents load on demand, avoiding eager downloads of large conversation histories. */
function RequestAttachment({ ticketId, attachment }) {
  const kind = attachment.kind || 'image';
  const [requested, setRequested] = useState(kind === 'image');
  const [blob, setBlob] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [downloadPending, setDownloadPending] = useState(false);
  const url = useImageUrl(blob);
  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    setError(null);
    setBlob(null);
    const segment = attachment.kind ? 'attachments' : 'images';
    api
      .get(`/tickets/${ticketId}/${segment}/${attachment._id}`, {
        responseType: 'blob',
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setBlob(data);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure);
      });
    return () => controller.abort();
  }, [ticketId, attachment._id, attachment.kind, requested, attempt]);
  useEffect(() => {
    if (url && downloadPending) {
      download(url, attachment.name);
      setDownloadPending(false);
    }
  }, [url, downloadPending, attachment.name]);
  return (
    <div className={`request-image request-attachment-${kind}`}>
      {error ? (
        <Failure
          error={error}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : kind === 'image' ? (
        url ? (
          <Image
            src={url}
            alt={`Request attachment ${attachment.name}`}
            width="100%"
          />
        ) : (
          <Spin aria-label="Loading attachment" />
        )
      ) : kind === 'video' ? (
        url ? (
          <video
            controls
            preload="metadata"
            src={url}
            aria-label={`Video attachment ${attachment.name}`}
          />
        ) : (
          <Button
            icon={<VideoCameraOutlined />}
            loading={requested}
            onClick={() => setRequested(true)}
          >
            Preview video
          </Button>
        )
      ) : (
        <Button
          icon={<FileOutlined />}
          loading={requested && !url}
          onClick={() => {
            if (url) download(url, attachment.name);
            else {
              setDownloadPending(true);
              setRequested(true);
            }
          }}
        >
          Download file
        </Button>
      )}
      <span>{attachment.name}</span>
      {attachment.size && (
        <small>{(attachment.size / 1024 / 1024).toFixed(2)} MB</small>
      )}
    </div>
  );
}

/** Both roles use authorized Axios reads. Message files mount only when their disclosure opens. */
export default function RequestImages({
  ticketId,
  attachments,
  images = [],
  compact = false,
}) {
  const [expanded, setExpanded] = useState(false);
  const files = attachments ?? images;
  if (!files.length) return null;
  const gallery = (
    <div className="request-images">
      <Image.PreviewGroup>
        {files.map((attachment) => (
          <RequestAttachment
            key={attachment._id}
            ticketId={ticketId}
            attachment={attachment}
          />
        ))}
      </Image.PreviewGroup>
    </div>
  );
  if (compact)
    return (
      <details
        className="message-attachments"
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary>Attachments ({files.length})</summary>
        <p>{files.map((file) => file.name).join(', ')}</p>
        {expanded && gallery}
      </details>
    );
  return (
    <Card className="detail-card" title={`Attachments (${files.length})`}>
      {gallery}
    </Card>
  );
}
