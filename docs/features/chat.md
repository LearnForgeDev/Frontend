# Chat and message history

Below the medium viewport breakpoint, the chat list and active conversation
share one pane, including in resized desktop windows. The header shows the
conversation name and a back control that returns to the list. Wider windows
show both panes. Resizing keeps the current conversation and draft.

Direct recipient links use `/app/chats?user=…&share=…`. Opening a link checks
current membership for both participants. Either participant can reopen their
conversation, and the URL selects the other participant. All other readers are denied. Choosing another recipient replaces the link.
Closing the thread or selecting a group clears its recipient and token.

## Status and scope

Branch/group and direct conversations, history, messages, attachments and call
invitations are connected. Local-first retention and the update-only status UX below
are requirements; the current implementation does not fully provide them.

Only in [mock payment builds](payments.md), quick chat and the chat workspace
require a Chats receipt. Creating a call also requires a Schedule and calls receipt.

## Required data behavior

Keep chat information in its domain state and expose it through the public chat hook.
The hook owns reading local data, requesting backend updates, sending messages and
applying confirmed results. Components do not choose between store, local database
and network themselves.

When backend information is unavailable, show authorized locally available history
and conversations. Retain that snapshot until the backend supplies newer information;
elapsed time, a failed request or a transport interruption must not clear history or
make the UI treat it as unusable. This is independent of a cache library's internal
freshness terminology.

A confirmed server edit/deletion or loss of access must still be applied. A partial
response must not erase unrelated retained records. Scope persisted data by account,
school and conversation, and avoid displaying it to a different account after logout.
Local fallback does not authenticate an account. Cold-start offline session behavior
must be agreed with the auth contract rather than bypassing session verification.

## User-visible update states

Do not expose connected, disconnected or reconnecting transport statuses. The user
should know when chat information is updating. Keep existing information usable
while updating and show a useful retry/error state if new information cannot be read.
An empty server-confirmed conversation differs from unavailable history with no
local snapshot.

Transport details remain internal to synchronization. A failed send must not be
shown as delivered. Keep draft text/attachments, expose retry and prevent duplicate
submission. Do not automatically send an old failed draft on reconnect without an
agreed outbox policy.

## Drafts, attachments and calls

Drafts belong to their conversation. A completed send clears only the submitted
snapshot, preserving edits made while sending. Attachment access follows the
[file domain](files.md). A storage quota refusal explains how to free space in
the upload progress panel. Existing attachments remain selectable.

Teachers and owners can create calls in conversations at their current school.
Chat displays a join button for recognized invitations with a same-origin call
link. Current links carry a school share token. Older school-specific call links
still work. Other destinations appear as ordinary message links with the address
visible. The server checks room access. Students can open invitations from both
full and quick chat and [wait for a teacher or owner](calls.md) before entering.
The school quick chat stays hidden on the call page to keep controls accessible.

## Existing behavior and gaps

History is read from the backend and realtime notifications trigger history
refresh. Full and quick chat show loading and retry separately from a confirmed
empty history. Transient failures keep the last successful history for that
account, school and conversation in memory. An authorization denial or missing
thread clears those messages. Message sends use the realtime transport.
Only a matching server sender ID marks a message as the current account’s own.
The full chat page and the bottom-right quick chat use the same account- and school-scoped member list.
Only other confirmed school members appear as direct contacts. Selecting one
opens the existing backend history immediately, including messages received
before the first visit. Contact labels apply to both new and existing conversations.
A member-list failure can be retried in either view.
The quick chat opens on the direct tab and is available inside authorized school
routes outside the full chat page. Switching schools resets its selection.
The member list has no conversation ordering or unread state. Drafts are in memory.

The required account-scoped local history fallback, backend-confirmed replacement
rules and update-oriented UI still need implementation. Existing tests cover draft
recovery and stale-send handling. Browser journeys now check independent participants,
group/direct delivery, attachments and reload. They still do not prove a durable
local-first inbox or the required update-only UI.

## Local database decision

A local SQL database is being considered for chat persistence. No storage engine,
schema, retention policy or migration approach has been selected. It would be a
persistence adapter behind the hook, not a second UI source of truth. Server update
identity/versioning, deletion reconciliation and access revocation need an agreed
contract before choosing that design.

See [chat acceptance scenarios](../e2e/files-and-chat.md) for existing and required checks.
