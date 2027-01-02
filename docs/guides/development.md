# Development setup

Use [package.json](../../package.json) for scripts and dependencies, and the
[verification workflow](../../.github/workflows/test.yml) for runtime/toolchain settings.
Follow the repository's executable configuration instead of duplicating versions
or deployment commands in documentation.

## Backend availability

The backend is not guaranteed to be available. Check the existing environment before
assuming an integration flow can run. Every local deployment, including starting a
local backend or its dependencies, requires explicit approval from the project owner.
Prepare the concrete setup and resource needs before requesting that approval.

Do not start a local stack to work around an unavailable backend without approval.
Do not use reverse tunnels. Heavy verification belongs in CI.

## Server runtime

Use the scripts in [package.json](../../package.json) to start the development or
production server. Read [server configuration](../../next.config.ts) for public
configuration and backend rewrites. Keep server-only backend targets out of public
browser configuration. Rewrites are selected at build time.

Production needs a Node server behind the existing reverse proxy. The standalone
artifact includes its runtime dependencies, public files and client assets. The
[deployment workflow](../../.github/workflows/deploy.yml) requires explicit dispatch
from protected `main` and approval in the `production` GitHub environment. It builds
on the deployment runner with the existing process-manager service name and upstream
port. Confirm that the reverse proxy forwards page requests and websocket upgrades to
that service before the first SSR rollout. Do not deploy while validating a code change.

## GitHub environment setup

Protect the `main` branch, restrict `production` to `main`, require an owner reviewer,
and prevent self-review.
Set its `BACKEND_URL` variable and move `SSH_HOST`, `SSH_USER` and `SSH_PRIVATE_KEY`
to environment secrets. Set `SSH_KNOWN_HOSTS` to the deploy host's known-hosts entry
from a trusted server console or verified inventory. The deploy job requires that key
and refuses the connection when it changes. Update it through the same trusted source
during a planned rotation.

For `ci-backend`, require approval by an administrator of both repositories.
Disable self-review and admin bypass. Allow only `main` and `refs/pull/*/merge`.
Create a dedicated read-only SSH deploy key on `LearnForgeDev/Backend-General`.
Store its private key only in the `ci-backend` environment secret
`CI_BACKEND_DEPLOY_KEY`. The pinned checkout uses it without persisting credentials.
Remove repository-level SSH secrets and retire `CI_BACKEND_TOKEN`, `CI_BACKEND_URL`,
`CI_BACKEND_REF` and `CI_ADMIN_TOTP_SECRET` when all workflows have migrated.
Configure both environments before using
the workflow. Backend E2E stays required. Approving the job trusts the exact revision with
read access to the checked-out private backend source. Contributions from forks
require a reviewed branch in this repository for the private integration check because
fork workflows lack environment credentials.

## Configuration

Keep machine-specific configuration and credentials out of tracked files. Values
embedded in the browser bundle are public and must not contain secrets. Read the
current environment/configuration definitions when changing API routing or build
behavior; do not copy their defaults into a second source of truth.

For delivery, use the [deployment workflow](../../.github/workflows/deploy.yml).
Any script-specific purpose or caveat belongs with its definition in
[package.json](../../package.json), not repeated here.

See [architecture](../../ARCHITECTURE.md), [naming](naming.md),
[component conventions](react-components.md) and [testing](testing.md) before changing code.
