# Routes

TanStack Start uses **file-based routing**. Every `.tsx` file in this directory
defines a route. Do **not** create `src/pages/`, `src/routes/_app/index.tsx`, or
`app/layout.tsx` — those are Next.js / Remix conventions. The only root layout
is `src/routes/__root.tsx`.

## Conventions

| File                     | URL                                                     |
| ------------------------ | ------------------------------------------------------- |
| `index.tsx`              | `/`                                                     |
| `about.tsx`              | `/about`                                                |
| `users/index.tsx`        | `/users`                                                |
| `users/$id.tsx`          | `/users/:id` (dynamic — bare `$`, no curly braces)      |
| `posts/{-$category}.tsx` | `/posts/:category?` (optional segment)                  |
| `files/$.tsx`            | `/files/*` (splat — read via `_splat` param, never `*`) |
| `_layout.tsx`            | layout route (renders children via `<Outlet />`)        |
| `__root.tsx`             | app shell — wraps every page; preserve `<Outlet />`     |

`routeTree.gen.ts` is auto-generated. Don't edit it by hand.

The `/evaluation` route contains a browser-local evaluation workspace. It
requires the existing Supabase session and is enabled in development by default.
Set `VITE_ENABLE_EVALUATION_DASHBOARD=false` to disable it locally; production
builds return 404 unless `VITE_ENABLE_EVALUATION_DASHBOARD=true` is explicitly
configured.
The rubric itself (`src/lib/evaluationCriteria.ts`) is served only by the
`getEvaluationCriteria` server function (`src/lib/services/evaluation.functions.ts`):
the server checks the caller's Supabase access token with Supabase and returns the
criteria only to a confirmed email listed in the server-only
`EVALUATION_ALLOWED_EMAILS` variable. Signing up is open, so a session alone is
not enough; other accounts see "no access". Never import `evaluationCriteria` or
`evaluationAccess` from browser code — `src/test/evaluation-access.test.ts`
checks the client files. The flag also decides at build time whether the page
code is bundled at all (`src/test/evaluation-bundle.test.ts`).
The local records are not encrypted or synchronized and must not contain secrets
or tender content. Collaborative access requires a separate authorization design.
