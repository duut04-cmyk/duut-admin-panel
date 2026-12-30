# Admin-panel CI and local test workflow

The Admin-panel repository runs its own complete Vitest suite through `npm test`.
Tests and configuration are self-contained in this repository; no sibling
backend checkout or `/tmp/opencode` harness is required.

## Local commands

```bash
cd admin-panel
npm ci
npm run typecheck
npm run typecheck:tests
npm test
npm run lint
npm run build
```

`npm test` runs all repository test files:

- `tests/waitlist.*.test.ts`, `tests/bff-proxy-errors.test.ts` and the added
  response-validation/environment tests for the Waitlist admin implementation.
- `tests/admin-panel-*.test.ts`, the existing Admin regression suite.

## Test configuration

- `vitest.config.mts` sets the `@` alias to `./src`, Node test environment, and
  the `tests/**/*.test.ts` include pattern.
- `tsconfig.test.json` extends the application `tsconfig.json` for test
  typechecking via `npm run typecheck:tests`, enabling `allowImportingTsExtensions`
  for the repository's explicit `.ts`/`.tsx` test imports.
- `vitest` is a direct devDependency pinned to the version compatible with the
  existing Admin test suite and Node 22.

## CI workflow

`.github/workflows/ci.yml` installs only this repository from its committed
`package-lock.json`, then runs lint, default Turbopack production build,
application typecheck, test typecheck, the complete Vitest suite, and Prettier
checks for tests and test configuration. No backend sibling checkout or
production secrets are required.

## Integration and E2E

`npm run qa:e2e` and the acceptance script still require running local
applications, seeded admin credentials, and `.env.local`; they are not part of
the unit/CI test command.
