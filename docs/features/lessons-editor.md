# Lessons and rich-text editor

The lesson editor and homework share a domain-neutral Lexical composition core.
Lesson-specific media, publication controls, source-version checks and draft recovery
remain owned by Lessons. Homework uses its own compact rich-text toolbar and owns
its uploads, answers and save lifecycle. Each editor has its own identity and focus;
mounting a homework question does not steal focus from another input.

The shared page header owns the article title, catalogue back action and publication controls.

## Status and scope

Implemented: school lesson catalogue, creation/deletion, server-backed rename,
document viewing, publishing and local drafts. Routes are `lessons` and
`lessons/:lessonId`. Teachers can edit on tablets and computers through `?edit=true`. On phones, teachers can browse the catalogue and read articles. Opening an article from the catalogue or an edit link shows a Russian read-only notice. Article creation, renaming, deletion and publishing are available on tablets and computers. Students read published content.

## Behavior and rules

Article content uses the same product name in the catalogue, editor and course reader.

The product calls lesson resources articles (`Статьи`). Creation, rename, search,
empty states and accessibility labels use article terminology; existing lesson
identifiers, API contracts, routes and draft storage keys remain unchanged.

The equation editor follows its explicit inline flag: inline equations use a
single-line input and block equations use a textarea. Forwarded object/callback
refs attach to the chosen field; inspecting the ref container is not a DOM-type test.
Image uploads remain pending through URL validation and insertion, and failures use
the existing insertion error message before the upload action finishes.
For article creation, attachments and drops, a [file storage quota](files.md)
refusal offers actions to free space or request a higher limit.

Creation uploads a blank document before submitting the article. The tab
retains its file ID by account, school and input. Only a definitive rejection
of a fresh submission allows cleanup. A timeout, conflict or failed cleanup
leaves the ID for recovery. Retry checks the catalogue for the exact document
first and opens an existing article. Otherwise it checks the uploaded file and
asks before resubmitting. A failed check blocks another upload.

The backend does not reclaim unused article uploads, check references on
generic file deletion or deduplicate article creation. A closed tab or an
upload whose ID never arrives can still need server cleanup. An earlier
request still executing during a confirmed retry can create duplicate
records. Safe garbage collection and exactly-once creation require server support.

Lesson metadata and its referenced JSON file are loaded before mounting the editor.
Missing metadata/content must not become a successful empty editable document.
Rich document content supports formatting and custom media/math/graph nodes.

Document changes can be retained as local drafts. Explicit saving publishes a
serialized document through the lesson update endpoint; renaming uses the same
server-backed update path for metadata. A successful publication is different from
a local autosave and is expected to be visible to an authorized second user.

The edit session carries the source file's `storageKey`. Saving sends
`expectedStorageKey`; a different current version blocks overwriting from a stale
draft. A conflict response refreshes metadata. Loading the current version discards
the local draft explicitly, rather than silently replacing user input.

## Document workspace

Article editing and viewing fill the available workspace width and height. The
page owns the available height; the document scrolls within the remaining space
while its toolbar, title and publication controls remain reachable. The editor has
no centered sheet width cap. Course article readers use the same full-width,
scrollable document area. This sizing does not make embedded homework editors
full-screen or change draft, publication or mobile-editing rules.

## Catalogue cards

The searchable catalogue and the editor's live card share an edge-to-edge cover and an inset area for the title, actions and excerpt.
The default cover comes from the first usable image in document order. Without an image the card typesets an opening passage.
Teachers can select an article image, choose a text passage, or upload a school image. The editor updates its card while typing.
Removing the selected image or passage restores automatic selection. The header
toggle animates the card panel beside the document on wide screens and below it
on tablets. Hiding the panel preserves its cover choices and removes its controls
from keyboard navigation. The transition respects reduced-motion preferences.

Cover choices travel with the local article draft. Explicit publication commits the choice and document under the same storage-version check.
The school catalogue receives resolved preview metadata on its existing list response. The article-specific cover endpoint serves uploaded draft images only to the uploader. After publication it checks both article and source access before serving the published cover to another reader. Uploads belong to one article and stay out of the school file directory.
The backend backfills existing documents independently. An article without metadata or a readable image still displays its title and available excerpt.

## Data and dependencies

In [mock payment builds](payments.md), the Today summary requests the article
catalogue only when the active school has an Articles receipt.

The backend owns lesson metadata and published content. Local draft keys include
user, school and lesson IDs. Changes made in the publishing editor while a save is pending retain the resulting storage key for recovery and the next save. A different draft from another tab keeps its original base and conflict checks.

Successful saving updates lesson metadata/content caches and invalidates lesson
lists, courses and course lesson-content queries. Content and file ownership are
separate: a shared file must not permit overwriting another lesson's material.
The existing file-manager folder/move code is not a complete connected catalogue workflow.

## Failure handling and limitations

Keep drafts after publication errors and show storage failures separately. Do not
claim publication from a toast alone. Preserve concurrent-save/version protection.
Catalogue deletion now offers confirmation/cancel. External media and graph-service
availability are separate from document persistence.
Graph nodes load the locked Desmos package on demand. A calculator load failure
stays within its graph node and leaves the rest of the article readable.
Phone viewing keeps the published document and media accessible.

## Verification

- Draft rules and file/content helpers.
- Editor browser tests cover publication/rename visible to a student, offline draft recovery, shared-file protection, concurrent-browser conflicts, metadata errors and invalid document rejection.
- Browser flows also cover keyboard opening, confirmation/cancel deletion, inline/block formatting, undo/redo, published attachments and selected media insertion.
- [Editor acceptance scenarios](../e2e/lessons-and-editor.md) include additional formatting/media checks.

## When changing this feature

Recheck [course lesson consumption](courses.md), [file contracts](files.md), account
isolation and editor chunk deferral. Preserve the distinction between local draft,
published version and server-confirmed rename.

Editor code loads in the browser after session confirmation. A failed editor import
must reach the page recovery controls rather than leave an indefinite spinner.
