import multer from 'multer';
import sharp from 'sharp';
import rateLimit from 'express-rate-limit';

const types = new Set(['image/jpeg', 'image/png', 'image/webp']);
const parse = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 3,
    fileSize: 5 * 1024 * 1024,
    fields: 1,
    fieldSize: 32768,
    parts: 4,
  },
  fileFilter: (_req, file, done) =>
    done(
      types.has(file.mimetype)
        ? null
        : uploadError('Use JPEG, PNG or WebP images'),
      types.has(file.mimetype),
    ),
}).array('images', 3);
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many image uploads; try later' },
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
              ? 'Each image must be 5 MB or smaller'
              : error.name === 'MulterError'
                ? 'Attach up to 3 images with one request payload'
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
