import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';
import sharp from 'sharp';
import rateLimit from 'express-rate-limit';

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const binaryTypes = new Map([
  ['application/pdf', 'pdf'],
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
]);
const types = new Set([...imageTypes, ...binaryTypes.keys(), 'text/plain']);
const parse = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 3,
    fileSize: 10 * 1024 * 1024,
    fields: 1,
    fieldSize: 32768,
    parts: 4,
  },
  fileFilter: (_req, file, done) =>
    done(
      types.has(file.mimetype)
        ? null
        : uploadError('Use JPEG, PNG, WebP, PDF, TXT, MP4 or WebM attachments'),
      types.has(file.mimetype),
    ),
}).fields([
  { name: 'images', maxCount: 3 },
  { name: 'attachments', maxCount: 3 },
]);
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attachment uploads; try later' },
});
function uploadError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

/** JSON creation stays compatible. Multipart runs only after authentication/role checks. */
export function parseRequestImages(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  limiter(req, res, () =>
    parse(req, res, (error) => {
      if (error)
        return next(
          uploadError(
            error.code === 'LIMIT_FILE_SIZE'
              ? 'Each attachment must be 10 MB or smaller'
              : error.name === 'MulterError'
                ? 'Attach up to 3 files with one request payload'
                : error.message,
            error.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
          ),
        );
      try {
        // A single strict JSON field avoids coercing nested form values or trusting tenant fields.
        if (
          Object.keys(req.body).length !== 1 ||
          typeof req.body.payload !== 'string'
        )
          throw uploadError('A request payload is required');
        req.body = JSON.parse(req.body.payload);
        req.files = Object.values(req.files || {}).flat();
        next();
      } catch {
        next(uploadError('Invalid request payload'));
      }
    }),
  );
}

/** Decode actual pixels, cap dimensions, strip metadata and store only normalized raster bytes. */
export async function normalizeImages(files = []) {
  const images = [];
  for (const [index, file] of files.entries()) {
    if (file.size > 5 * 1024 * 1024)
      throw uploadError('Each image must be 5 MB or smaller', 413);
    try {
      const image = sharp(file.buffer, {
        limitInputPixels: 20000000,
        failOn: 'warning',
      });
      const metadata = await image.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        (metadata.pages || 1) > 1
      )
        throw new Error('Unsupported image');
      const { data, info } = await image
        .rotate()
        .resize({
          width: 1920,
          height: 1920,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      if (data.length > 2 * 1024 * 1024) throw new Error('Image too large');
      images.push({
        name: `image-${index + 1}.webp`,
        kind: 'image',
        contentType: 'image/webp',
        size: data.length,
        width: info.width,
        height: info.height,
        data,
      });
    } catch {
      throw uploadError(
        'An image is invalid, animated or too large to process',
      );
    }
  }
  return images;
}

function safeName(name, extension) {
  const stem = String(name || 'attachment')
    .normalize('NFKC')
    .replace(/\.[^.]*$/, '')
    // Filename sanitization intentionally removes ASCII control characters.
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f\x7f/\\<>:"|?*]/g, '_')
    .trim()
    .slice(0, 100);
  return `${stem || 'attachment'}.${extension}`;
}

/** Only allow bounded known formats. Documents download as files; detection is not malware scanning. */
export async function normalizeAttachments(files = []) {
  const attachments = [];
  for (const file of files) {
    if (imageTypes.has(file.mimetype)) {
      const [image] = await normalizeImages([file]);
      image.name = safeName(file.originalname, 'webp');
      attachments.push(image);
      continue;
    }
    if (!file.buffer?.length || file.size > 10 * 1024 * 1024)
      throw uploadError('Empty or oversized attachment');
    try {
      // Bound signature inspection independently of upload size. Images undergo full pixel decoding above.
      const detected = await fileTypeFromBuffer(file.buffer.subarray(0, 65536));
      if (file.mimetype === 'text/plain') {
        if (detected) throw new Error('Binary file');
        const text = new TextDecoder('utf-8', { fatal: true }).decode(
          file.buffer,
        );
        // Reject binary controls while allowing text newlines and tabs.
        // eslint-disable-next-line no-control-regex
        if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))
          throw new Error('Binary text');
      } else if (
        !binaryTypes.has(file.mimetype) ||
        detected?.mime !== file.mimetype
      )
        throw new Error('Unsupported content');
      attachments.push({
        name: safeName(
          file.originalname,
          binaryTypes.get(file.mimetype) || 'txt',
        ),
        kind: file.mimetype.startsWith('video/') ? 'video' : 'file',
        contentType: file.mimetype,
        size: file.buffer.length,
        data: file.buffer,
      });
    } catch {
      throw uploadError(
        'Attachment content does not match a supported file type',
      );
    }
  }
  return attachments;
}
