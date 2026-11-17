# Request image attachments

Client request creation and admin board creation accept up to **3 JPEG, PNG or WebP images, 5 MB each**. Select files under Attach images; selected previews can be removed before submitting. Request details show thumbnails to authorized admins and the owning company's users; click an image for the larger preview. This release attaches images during creation, not to existing requests or comments.

## Storage and permissions

Images are stored as separate `TicketImage` documents in the existing MongoDB database, indexed by ticket and organisation. Each normalized image is at most 2 MB. This keeps ticket list documents small and avoids ephemeral hosting disks, public upload directories or new storage credentials. Images, ticket, initial activity and relevant notifications commit in the same transaction; failures do not leave orphan files. MongoDB backups must include the new collection. For higher-volume use, private object storage would reduce database storage and bandwidth costs; it is not configured or claimed here.

`GET /api/tickets/:id` includes an `images` metadata list without binary data. `GET /api/tickets/:id/images/:imageId` requires an active session and independently authorizes the parent ticket using the same server tenant scope, then matches the image to both that ticket and its organisation. Knowing a URL/image ID grants no access. Admins may view across clients; Company B receives 404 for Company A's images. Responses use no-store, a fixed image content type/filename and nosniff. There are no public image links or deletion endpoints. Archiving a board card preserves its images and history.

## Upload contract and validation

Existing JSON creation requests remain unchanged. With files, POST `/api/tickets` or `/api/companies/:companyId/tickets` as multipart with a single `payload` JSON field and repeated `images` file parts. The browser supplies the multipart boundary. Strict payload schemas still reject injected tenant, creator or role fields. Client ownership comes from the authenticated user; admin board ownership comes from its authorized URL company.

Multipart is allowed only on these creation routes, requires an exact trusted Origin and retains the Fetch Metadata/session checks. This matters because multipart is a browser-simple content type. Authentication and role checks precede file parsing. The existing JSON-only policy remains on other write routes. Image uploads are limited to 20 requests per IP per 15 minutes, per API process; shared ingress limits are required for multiple instances.

[Multer](https://expressjs.com/en/resources/middleware/multer/) bounds file count, individual size, form fields and parts. [Sharp](https://sharp.pixelplumbing.com/api-constructor/) validates decoded format and limits input to 20 million pixels; SVG, unsupported/corrupt images and detected animations are rejected. Accepted images are oriented, resized to fit 1920×1920, converted to WebP and bounded to 2 MB. [Metadata is stripped](https://sharp.pixelplumbing.com/api-output/); originals and EXIF/GPS metadata are not preserved. This is normalized image validation, not an antivirus or sensitive-content scanner. Users should avoid attaching sensitive material.

The viewer retrieves protected blobs through Axios and revokes preview object URLs on removal/unmount; it does not store them in localStorage. CSP allows `blob:` for images only to support these previews. No additional environment variables, public bucket or disk volume are required. Production must allow multipart requests up to approximately 16 MB at its ingress and include Sharp's native dependencies in its normal `npm ci` installation. The Dockerfile continues using Debian Node images; an image build/deployment was not executed for this feature.

## Focused verification

Run only the attachment suites during development:

```bash
npm run test -w apps/api -- test/images.test.js
npm run test -w apps/web -- test/images.test.jsx
```

They cover actual image normalization, three-file uploads, binary/metadata authorization, cross-company and wrong-ticket rejection, upload size/count/type limits, trusted-Origin checks, strict tenant validation, admin board uploads, JSON compatibility, transactional rollback, file previews/removal and Axios multipart/blob transport. Tests use disposable MongoDB and synthetic files, never Atlas or customer images. Full regression/build and deployed/browser checks are separate release verification; see `VERIFICATION.md` for what was actually executed.
