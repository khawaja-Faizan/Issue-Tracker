import { useId, useState } from 'react';
import { Button } from 'antd';
import { useImageUrl } from './useImageUrl.js';

function SelectedImage({ file, onRemove, disabled }) {
  const url = useImageUrl(file);
  return (
    <li>
      <img src={url || undefined} alt={file.name} />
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

/** Client-side limits give quick feedback; the API independently validates actual image bytes. */
export default function ImagePicker({
  value = [],
  onChange,
  disabled = false,
}) {
  const id = useId();
  const [error, setError] = useState('');
  return (
    <div className="image-picker">
      <label htmlFor={id}>Attach images</label>
      <input
        id={id}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled}
        aria-describedby={`${id}-help ${id}-error`}
        onChange={(event) => {
          const files = [...value, ...event.target.files];
          event.target.value = '';
          if (files.length > 3) {
            setError('Attach up to 3 images.');
            return;
          }
          if (
            files.some(
              (file) =>
                !['image/jpeg', 'image/png', 'image/webp'].includes(
                  file.type,
                ) || file.size > 5 * 1024 * 1024,
            )
          ) {
            setError('Use JPEG, PNG or WebP images, up to 5 MB each.');
            return;
          }
          setError('');
          onChange(files);
        }}
      />
      <p id={`${id}-help`}>
        Optional: up to 3 JPEG, PNG or WebP images, 5 MB each. Images are
        resized for viewing; avoid sensitive information.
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
