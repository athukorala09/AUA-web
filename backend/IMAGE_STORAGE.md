# Uploaded images

Uploads are stored as binary files in `backend/uploads/images/`, named with a
random UUID and a verified file extension, for example
`319c2c6b-3285-4ba9-84a0-18c9d05858b4.jpg`. The directory is created on demand.
Uploaded files are excluded from Git.

MongoDB stores only this filename in the existing fields: `Novel.coverImage`,
`Poem.imageUrl`, `Admin.profilePicture`, and `Admin.aboutStoryImage`.
Existing field names are retained for compatibility. HTTP/HTTPS image URLs remain
supported and are stored as URLs; remote images are not downloaded.

## API contract

- Existing authenticated create/update endpoints still accept a Base64 image data
  URL in the corresponding image field. The server validates the encoding, file
  signature, supported type (PNG, JPEG, GIF, WEBP, AVIF), and decoded size (at most 5 MiB),
  then writes the file before saving its ID in MongoDB. No new dependencies or
  separate upload request are required.
  The actual file signature determines the stored extension and served MIME type;
  mislabeled supported images are normalized without changing their bytes.
- JSON responses contain the stored image ID. The frontend resolves it to
  `GET /api/images/{id}` for display. That public endpoint returns the image bytes
  with the appropriate content type and a one-year immutable cache policy. A
  different image always gets a different ID. Unknown or invalid IDs return 404.
- During editing, omitting the image field keeps its current value; submitting
  its current ID also keeps it. An empty string removes the image. Supplying a
  different existing ID is rejected to prevent shared ownership and accidental
  deletion. Invalid images return 400 from write endpoints.
- Replacing/removing an image or deleting its poem/novel removes the old file
  after the database operation succeeds. A definitively failed save removes a
  newly created file and retains the previous image. If a database connection
  drops during a save, its outcome may be uncertain: the new file is retained
  and logged so a committed database reference cannot become a missing image.
  Verify that record before removing an unreferenced file. Cleanup failures are
  logged for maintenance.
- `GET /api/novels/{id}/cover` and `GET /api/poems/{id}/image` remain supported:
  they redirect to stored files or external URLs, or return legacy embedded data.
  These changing URLs use `no-cache`; only unique file URLs use immutable caching.
- Admin profile and About image responses likewise return IDs for local uploads.
  Use the frontend's `getImageUrl` helper when displaying these values.

## Migrate existing embedded images

Back up the database first. Stop writes while migrating so no administrator is
editing the same records. From the `backend` directory, with its normal `.env`:

```sh
npm run migrate:images
```

The command processes novels, poems, profile pictures, and About images. It writes
each file before replacing the Base64 value in its document. It is safe to rerun:
already migrated IDs and external URLs are skipped. Unsupported or damaged image
values are reported with their model, document ID, and field, and are left in
MongoDB while other images continue migrating. The command exits with a nonzero
status if any image needs attention; replace the reported images in the dashboard
and rerun. Filesystem and definitive database write errors stop the migration
immediately and identify the affected record. Interrupted writes are not replayed;
their files are retained until the database reference can be verified.
Old embedded images continue to display even before migration.

### Interrupted Atlas connections

The migration verifies its connection with an authenticated ping. Connection
establishment and cursor reads retry transient network/pool failures up to three
attempts, with 500ms and 1000ms delays. A broken cursor is recreated in document ID
order after the last completed document. Completed migrations are not repeated.
Authentication, validation, filesystem, and write errors are not blindly retried.

If `SSL alert number 80` or a cleared connection pool persists after retries,
check Atlas **Network Access** for your current public IP, cluster status, and
firewall/VPN connectivity to port 27017. This is a connection/TLS failure rather
than an image-format error. Retries cannot repair a persistent network policy or
server-side TLS problem; do not disable certificate verification to work around it.
See [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/).

## Deployment and backup

Mount a persistent disk/volume at `backend/uploads/images/` in production and give
the backend process read/write permission. Back up this folder together with
MongoDB and restore them together. Deployments must preserve this folder. Multiple
backend instances need a shared filesystem (or a future move to object storage).
Do not use ephemeral hosting storage for uploads.

The browser still submits Base64 JSON so the current upload controls and image
compression continue to work. This change removes Base64 from persistent storage;
it does not remove its overhead while uploading. The existing 8 MiB JSON request
limit still applies to the entire request, including book text and image data.
