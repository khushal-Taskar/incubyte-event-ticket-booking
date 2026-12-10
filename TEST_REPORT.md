# Test report

Run from the repository root:

```text
npm test

Test Files  1 passed (1)
Tests       4 passed (4)
```

```text
npm run build

vite production build completed successfully.
```

Manual API smoke check:

- `GET /api/health` returned `{ "status": "ok" }`.
- `POST /api/auth/register` created a user in the SQLite database.
- `GET /api/events` returned the seeded upcoming event collection.

The first local install attempt with `better-sqlite3` was blocked by the host's missing Visual Studio C++ toolset on Node 24. The implementation was changed to Node's built-in persistent `node:sqlite`, then dependencies, tests, build, server startup, and smoke checks were rerun successfully.
