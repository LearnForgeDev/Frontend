# Testing policy

The browser workflow runs against the backend revision pinned in CI. A shared test
backend is eligible only when its configured `CI_BACKEND_REF` matches that revision;
otherwise CI creates its temporary backend. This keeps new homework contracts and
tenant migrations under test before deployment, without relying on an older shared
server. The frontend and companion backend draft PRs must retain matching revisions.
The seed preserves tenant profiles already created by school provisioning instead
of inserting duplicate owners. CI School starts with an active subscription so
invitation tests can add students and teachers. CI Other School uses free limits.
Subscription browser checks require server-side mock mode on an isolated test
database. They verify the mode before creating or confirming a renewal.
Keep the shared test backend on the same contract as the temporary backend.

Executable details belong in [package.json](../../package.json), the
[verification workflow](../../.github/workflows/test.yml) and the
[deployment workflow](../../.github/workflows/deploy.yml). Read the implementation
of a check before changing it; do not duplicate hook contents, runner defaults,
versions or build limits in prose.

## Choosing verification

Use focused tests for changed business rules and failure paths. Run lightweight
checks as appropriate. Heavy builds, backend environments and browser suites belong
in CI. Any local deployment requires explicit approval from the project owner.
Never use reverse tunnels to make a test environment available.

A PR must pass the configured checks before merge. Independent agent review applies
to the exact PR revision. Workflow presence alone does not establish repository
merge enforcement; inspect the actual repository settings when configuring it.

## What to test

- Domain state is accessed through the public feature hook and has one client owner.
- Endpoint operations preserve concrete Swagger request/response/error contracts.
- Account and school changes cannot expose previous data or accept late responses.
- Forms retain input on failure and do not submit duplicate writes.
- JWT expiry is decoded and checked, refresh failures are handled, and logout clears
  account state before full-page navigation.
- Draft, uploaded bytes and published resource are distinct outcomes.
- Chat retains authorized local information during failed refresh, applies confirmed
  backend updates and presents data-update progress rather than connection states.
- Resource cleanup and retry work after replacement, unmount and failed setup.

Unit tests should assert behavior rather than mirror implementation. Integration
checks should observe real persisted results, including a second authorized user
when the workflow shares data. A success toast alone does not prove persistence.

Use stable data and controlled time for boundary cases. A browser clock does not
change server token/expiration rules. Keep test data scoped so parallel users and
schools cannot interfere.

## Documentation and naming checks

Documentation validation checks the Git index locally and the committed snapshot
in CI. Markdown must be shorter than 300 lines, and local links and heading fragments
must resolve in that snapshot. External links are not fetched.

Business features must have a nonempty owning document. New features use a kebab-case
doc name. Legacy feature names and school-contained modules map to their business
docs; shared infrastructure maps to architecture. Removing a whole feature and its
doc is valid when no remaining references require it.

Update the owning document when behavior, contracts, ownership or failure handling
changes. For mechanical changes that leave existing knowledge accurate, explain why
in the PR description. The independent reviewer validates that outcome against the
reviewed SHA. Structural coverage does not require a meaningless prose edit.

Naming validation covers new and renamed paths, using staged paths locally and the
PR base in CI. An all-tracked-path audit also includes legacy violations. See
[naming](naming.md) for conventions and executable configuration for scope.

Lint first checks every tracked and unignored source file against the 400-physical-line
limit and singular type-sidecar suffix, without a baseline. It then checks multiline
braced conditionals, named type placement and imports across source, tests and scripts.
The same gates include `.mts` and `.cts` modules. Inline lint configuration is disabled,
and multiple statements on one line fail instead of bypassing the physical line limit.
Test discovery, changed-line coverage, naming and feature ownership include all
supported `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts` and `.cts` sources.
Only the literal erased `.type.ts` sidecar receives the type-file coverage exemption;
an executable file with a similar suffix still counts toward the unchanged 80% gate.
Type-aware promise rules reject floating or misused promises and non-thenable awaits;
unnecessary type assertions also fail. TypeScript keeps strict/no-unused checking and
requires explicit coverage of return paths and explicit inherited-member overrides.
Test compilation includes application type sidecars so ambient browser and routing
contracts match the application project without emitting those declarations.
Validator and custom-rule regressions use
the existing Node test gate. Full lint and type checking belong in CI when the local
toolchain or workload is unsuitable.

CI runs documentation content, documentation coverage and validator regressions as
separate jobs. The aggregate `ci` result fails when any required job fails or skips.
Knowledge handoff remains required by [AGENTS.md](../../AGENTS.md). Automated checks
verify structure and links; independent review checks the business explanation.

## Server rendering and browser recovery

Verify login and registration in raw HTTP responses and with JavaScript disabled.
Private records must not appear in anonymous HTML or shared server caches. Check
hydration errors, missing assets, query and hash preservation, back navigation and
relative school links after the server-rendered document becomes interactive.

The build policy reads the configured runtime's server manifests and client compiler
metadata. It preserves application entry budgets and deferred heavy-module checks.
Its client syntax baseline follows the modern server runtime rather than the removed
static bundler's ES2015 output. Read the executable policy for the exact limits.

A loading, error or expired-session screen must expose an action that lets the user
recover or leave. Cover rejected refresh, stalled restoration, explicit login,
onboarding logout and offline mutation failure. A manual test reload does not prove
that logout performs its own full-page navigation.

## Coverage evidence

CI publishes the full application coverage report and checks executable lines added
or modified against the PR base. The changed-line minimum belongs in the executable
coverage policy. Application lines absent from the report fail that check. A change
with no added executable application lines has no changed-line score.

Use the [acceptance catalogue](../e2e/README.md) and [coverage summary](../e2e/coverage.md)
to distinguish implemented assertions from desired tests. Existing coverage does
not yet prove all the architecture requirements above.

A captured screenshot is diagnostic evidence. Visual regression requires an
explicit baseline comparison. Meeting-token tests do not prove working audio/video.
Record what was actually run and its limitations in the handoff.
