# Request and message attachments

Both roles can attach up to **3 files per new request or message**. Supported formats are JPEG/PNG/WebP images (5 MiB each), PDF/TXT documents and MP4/WebM videos (10 MiB each). Client creation uses New request; admins create on a client's board. Both use the conversation composer to attach files to a reply. A message still requires 1–2,000 trimmed characters. Internal notes remain admin-only, including their filenames and binary URLs.

## Storage and permissions

The existing `TicketImage` model and `ticketimages` collection now store all allowed attachments. Keeping the collection preserves existing images without a migration. Records add `kind` (image/video/file) and nullable `activityId`; legacy documents without these fields remain ticket-level images. The added `{ticketId, activityId, organisationId}` index supports message associations. No live backfill or index deletion is required.

Bytes are excluded from JSON. `GET /api/tickets/:id` includes ticket-level `attachments`, an image-only legacy `images` list and `activities[].attachments`. `GET /api/tickets/:id/attachments/:attachmentId` authorizes the parent ticket through session-derived organisation scope, then matches the attachment's ticket and organisation. Message attachments additionally require a matching visible activity. Internal metadata is excluded in the database query. Company B receives 404 for Company A's attachments; clients also receive 404 for internal-note files. The legacy `/images/:imageId` route remains supported for images.

Files commit in the same MongoDB transaction as their ticket/comment, audit history and applicable notifications. A failed write leaves no orphan files. Archiving retains history and attachments. MongoDB backups must include `ticketimages`; private object storage is recommended if volume grows. There are no public upload directories, attachment edit/delete APIs or new storage credentials.

## Upload contract and security

JSON-only requests remain compatible. With files, use multipart containing one `payload` JSON field and repeated `attachments` parts; legacy `images` parts remain accepted within the shared three-file limit. Allowed POST routes are `/api/tickets`, `/api/companies/:companyId/tickets`, `/api/tickets/:id/comments` and the admin-only `/api/tickets/:id/notes`. The browser supplies the boundary. Strict payload schemas reject forged tenant, author, role and client visibility fields.

Authentication, role/company access checks and exact trusted Origin enforcement precede multipart parsing. Parent ticket access is rechecked inside the write transaction. Multer bounds count, size, fields and parts. The upload limiter allows 20 multipart requests per IP per 15 minutes per API process; multiple instances need shared ingress limits. Hosting ingress should permit approximately 31 MiB multipart requests. Memory buffering remains a trade-off for this low-volume portal.

Sharp decodes supported images within 20 million pixels, rejects corrupt/unsupported/animated inputs, orients/resizes to 1920×1920 and stores WebP up to 2 MiB without original EXIF/GPS metadata. File signatures must match declared PDF/MP4/WebM types; TXT requires valid UTF-8 without binary controls. Filenames are sanitized and extensions derived by the server. Signature checks are **not full document/video validation or malware scanning**. Synthetic test video headers verify detection, not playable encoding. Add a scanning/quarantine pipeline before broader file-format support or high-volume public uploads.

Authenticated Axios retrieves blobs. Images preview automatically; message galleries expand on demand, videos load when Preview video is clicked, and documents download with attachment disposition. No raw HTML is rendered. Object URLs are revoked on unmount; CSP allows blob images and video only. Responses use no-store, nosniff and same-origin resource policy. No environment variables or persistent disk volume are needed.

## Verification

```bash
npm run test -w apps/api -- test/images.test.js
npm run test -w apps/web -- test/images.test.jsx
```

These suites exercise image normalization, legacy links, type/count/size rejection, multipart Origin, strict tenant schemas, both-role uploads and replies, internal/cross-company binary access, transactional rollback and Axios blob/multipart transport. Tests use disposable MongoDB and synthetic files, never Atlas/customer data. See `VERIFICATION.md` for executed checks and remaining browser/deployment verification.
