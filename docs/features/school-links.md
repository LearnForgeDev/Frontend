# Portable school links

The workspace keeps the selected school in account-scoped browser storage. A link to a service uses the recipient’s active school. A link to a specific supported resource carries an opaque `share` token so it can also open in the correct school for another authorized user.

The backend owns the mapping. It verifies current school membership and resource access when issuing and resolving a token. The frontend matches the resolved destination to the requested resource before selecting the school and rendering it. The resource API still enforces its own permissions.

The verified destination selects its school on entry. If the user then confirms
a switch, the outgoing link cannot select its old school again while Today loads.
The guard hides the resource whenever its school differs from the active school.

Article, course, course lesson, calendar event, active call, direct conversation, homework and attempt links use this flow. A private conversation belongs to its two participants. A teacher-only destination still requires teaching access. Expired, inaccessible and mismatched links show an error. When access cannot be checked because of a request failure, the user can retry.

Old school-prefixed bookmarks validate membership before redirecting. A new unqualified detail URL without enough information to choose a school opens the school selector.

See [schools and access](schools-access.md), [chat](chat.md) and [calls](calls.md) for school switching and resource-specific rules.
