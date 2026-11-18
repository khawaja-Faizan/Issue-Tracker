import { useId, useState } from 'react';
import { Button } from 'antd';
import { FileOutlined, VideoCameraOutlined } from '@ant-design/icons';
import { useImageUrl } from './useImageUrl.js';

function SelectedImage({ file, onRemove, disabled }) {
  const image = file.type.startsWith('image/');
  const url = useImageUrl(image ? file : null);
  return (
    <li>
      <span className="selected-file-preview">
        {image ? (
          <img src={url || undefined} alt={file.name} />
        ) : file.type.startsWith('video/') ? (
          <VideoCameraOutlined />
        ) : (
          <FileOutlined />
        )}
      </span>
      <span>{file.name}</span>
      <Button
        size="small"
        disabled={disabled}
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
      >
        Remove
      </Button>
    </li>
  );
}

/** Client-side limits give quick feedback; the API independently validates content and enforces authorization. */
export default function AttachmentPicker({
  value = [],
  onChange,
  disabled = false,
}) {
  const id = useId();
  const [error, setError] = useState('');
  return (
    <div className="image-picker">
      <label htmlFor={id}>Attach files, images or videos</label>
      <input
        id={id}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,video/mp4,video/webm"
        disabled={disabled}
        aria-describedby={`${id}-help ${id}-error`}
        onChange={(event) => {
          const files = [...value, ...event.target.files];
          event.target.value = '';
          if (files.length > 3) {
            setError('Attach up to 3 files.');
            return;
          }
          if (
            files.some(
              (file) =>
                ![
                  'image/jpeg',
                  'image/png',
                  'image/webp',
                  'application/pdf',
                  'text/plain',
                  'video/mp4',
                  'video/webm',
                ].includes(file.type) ||
                file.size >
                  (file.type.startsWith('image/') ? 5 : 10) * 1024 * 1024,
            )
          ) {
            setError(
              'Use JPEG, PNG or WebP images up to 5 MB, or PDF, TXT, MP4 or WebM files up to 10 MB.',
            );
            return;
          }
          setError('');
          onChange(files);
        }}
      />
      <p id={`${id}-help`}>
        Optional: up to 3 files. JPEG/PNG/WebP images: 5 MB each. PDF/TXT
        documents and MP4/WebM videos: 10 MB each. Images are resized for
        viewing.
      </p>
      <span id={`${id}-error`} role="alert">
        {error}
      </span>
      <ul className="selected-images">
        {value.map((file, index) => (
          <SelectedImage
            key={`${file.name}-${file.lastModified}-${index}`}
            file={file}
            disabled={disabled}
            onRemove={() => {
              onChange(value.filter((_, position) => position !== index));
              setError('');
            }}
          />
        ))}
      </ul>
    </div>
  );
}
