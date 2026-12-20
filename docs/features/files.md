# Files and materials

Upload and camera actions live in the shared page header. Search, filters and list/grid controls stay with the file list inside the shared workspace padding.

## Status and scope

Implemented at `files`: listing/filtering, direct upload, download, preview and
confirmed deletion. File storage is also used by lessons, chat attachments and
[homework](homework.md).

## Behavior and rules

The product names the file workspace `Файлы`; the navigation and page heading
use the same name. This terminology change does not rename file APIs or routes.

Owners see a school disk meter. The used amount includes files and pending
upload reservations. The info button shows both amounts and free space in
decimal units. A small mark keeps nonzero usage visible. At or above the
limit the bar fills red, free space stays at zero and the actual usage
remains visible. The [subscription](subscriptions.md) read refreshes after each
upload batch or deletion, including failures. A failed quota read can be
retried independently of the files. Other roles see whom to ask for the
limit. They cannot read the owner-only subscription endpoint, and the
visible file list alone cannot establish school usage.

Deletion requires confirmation for a single file ID. Cancelling leaves the file in
place and keeps its name visible while the dialog closes.

Direct upload has three stages: request a presigned URL from the backend, transfer
bytes to storage, then complete the upload with the backend. Only completion
establishes the usable file record. Preserve checksum, progress and cancellation
handling in the existing transport; do not replace it with a component-level request.

The file and camera pickers copy the selected files and clear the input immediately.
After a failure or cancellation, users can select the same file again without
reloading. The upload queue processes each file in order, even if an earlier
upload fails or is cancelled. An empty selection starts no upload.

Every direct upload reserves the actual file size at presign. Each transfer needs
its own storage key, even for simultaneous uploads of identical files. On HTTP 409
with `upload_reservation_expired` or `upload_size_exceeds_reservation`, repeat
presign, byte transfer and completion once with a fresh key. Cancellation stops
that retry. A second reservation failure asks the user to upload again.
A `school_quota_exceeded` conflict on direct or multipart upload explains how to
free space or request more storage from the owner. The server counts outstanding
reservations. Existing authorized files remain usable and other conflicts retain
their usual behavior.

Lists use a school and category/bucket scope. Download obtains authorized file bytes.
An absent school disables listing without showing an error or a confirmed empty list.
Errors describe the HTTP outcome: denied access is not presented as a connection
failure. Explicit retry keeps the same school/category; cached failures are replaced
by a loading state while that retry is actually in flight. Empty results appear only
after successful loading.

The files page checks the full school list before applying the name and type
filters. Only an empty library suggests uploading a file, even if a filter is
active. When filters hide existing files, the hint suggests changing the search,
selecting another type or returning to all formats. With both filters active,
the hint offers both ways to broaden the results.

Membership visibility does not replace backend authorization: file access also
requires the member's tenant identity. A denial stays a denial until a real retry
succeeds; the frontend does not refresh credentials or invent access after HTTP 403.
Preview fetches supported text/image/PDF content; unsupported formats do not trigger
a preview download. PDF data is checked for its signature, and media rendering
failure is distinct from successful HTTP delivery.

## Data and dependencies

The backend owns metadata/access and object storage owns bytes. File public IDs,
storage keys and filenames have different purposes; never identify a record by its
display name alone. Lists are scoped by school and file category.

Homework question images use the homework bucket plus explicit question attachment.
Student answer files use attempt/question-specific authorization and content routes,
including retained submission files. Generic file access must not bypass those
ownership rules. Review annotations reference immutable answer-file identities.

Preview queries include school, file ID and category, accept cancellation and are
not retained after use. Created object URLs must be revoked on replacement/unmount,
including StrictMode cleanup. Late responses for file A must not replace file B.

## Failure handling and limitations

Keep upload/storage/registration failures distinct; do not claim success after only
the storage transfer. Preview errors provide retry; invalid media must not leave an
endless loading state. The current format detector is extension-based, not a complete
content-safety validator. Access to lesson/chat files still requires their domain rules.

## Verification

- Picker tests cover same-file retries after failure and cancellation, including the rest of a multi-file selection.
- Preview hook tests cover cancellation/races, offline retry, unsupported types, PDF validation and object-URL cleanup.
- File helpers cover checksums/content utilities.
- File-list checks cover disabled/idle scope, cached failure while retrying, access-denied versus transport errors, explicit retry, empty libraries and unmatched search or type filters.
- Core browser tests cover real object-storage upload/content/deletion.
- Browser flows also cover valid image/text preview, UI download/delete, cancellation, multiple/drop uploads and access refusal. Deliberately invalid PNG/PDF cases establish error/retry; they do not prove valid PDF rendering.

## When changing this feature

Review [lessons](lessons-editor.md), [chat attachments](chat.md), resource cleanup and
storage access. See [file/chat acceptance scenarios](../e2e/files-and-chat.md).
