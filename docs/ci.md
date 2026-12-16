# Admin Panel CI

Workflow: `.github/workflows/ci.yml` (runs on pull requests and pushes to `control-panel`).

The existing admin test command delegates to backend Vitest tests:

```bash
npm test
# expands to: npm --prefix ../backend test -- tests/admin-panel-
```

Because the backend and admin-panel repositories are separate, the admin-panel
workflow checks both repositories out as siblings under `$GITHUB_WORKSPACE`:

```text
$GITHUB_WORKSPACE/
├── admin-panel/   (this repository)
└── backend/       (duut04-cmyk/doot-backend, ref integration)
```

That preserves the existing `../backend` relative path used by `npm test`; no
application scripts or lockfiles are changed.

## Required manual secret configuration

The backend repository is separate and may be private. The default
`GITHUB_TOKEN` is scoped to the admin-panel repository and must not be assumed
to have access to `duut04-cmyk/doot-backend`.

Configure this repository secret manually in GitHub:

- **Secret name:** `BACKEND_REPO_TOKEN`
- **Type:** Fine-grained personal access token (or equivalent GitHub App token)
- **Repository access:** only `duut04-cmyk/doot-backend`
- **Minimum permission:** `Contents: Read-only` (metadata read is implicit)
- **No write, actions, packages, or administration permissions are required**

`actions/checkout` uses this token only for the backend checkout step, with
`persist-credentials: false`. If the backend is intentionally public, a
minimally scoped read token can still be supplied via the same secret path.

The backend checkout is pinned to `ref: integration`. Update the workflow ref if
the backend integration branch changes.

## Fork pull request limitation

GitHub does not expose repository secrets to workflows triggered by pull
requests from forks. The admin-panel workflow requires `BACKEND_REPO_TOKEN` to
check out the private backend repository, so fork pull requests cannot complete
the cross-repository checkout unless an alternative authorized workflow is
used. Do not expose `BACKEND_REPO_TOKEN` or other repository secrets to
untrusted fork code; private cross-repository CI requires same-repository pull
requests or a repository policy that prevents fork pull requests.

Do not configure production credentials. `DATABASE_URL` and `DIRECT_URL` in the
workflow are non-secret localhost placeholders solely for Prisma CLI
generate/validate during install; no database service is used, and
`TEST_DATABASE_URL` is intentionally not configured.

Playwright E2E (`npm run qa:e2e`) is intentionally excluded from default CI: it
requires running applications, seeded admin credentials, and `.env.local`.
