# VaultX

Personal finance manager. Built with Next.js (App Router), TypeScript, Tailwind CSS and npm.

## Getting started

```bash
nvm use
npm ci
npm run dev
```

## Scripts

| Script                                    | Purpose                        |
| ----------------------------------------- | ------------------------------ |
| `npm run dev`                             | Start dev server (Turbopack)   |
| `npm run build`                           | Production build               |
| `npm run eslint:check` / `eslint:fix`     | Lint                           |
| `npm run prettier:check` / `prettier:fix` | Format                         |
| `npm run tsc:check`                       | Type check                     |
| `npm run test` / `test:watch`             | Unit tests (Vitest)            |
| `npm run e2e`                             | End-to-end tests (Playwright)  |
| `npm run db:up` / `db:down`               | Start / stop local Postgres    |
| `npm run db:generate`                     | Generate the Prisma client     |
| `npm run db:migrate`                      | Create and apply dev migration |
| `npm run db:deploy`                       | Apply pending migrations       |
| `npm run db:reset`                        | Reset the local database       |
| `npm run db:studio`                       | Open Prisma Studio             |

## Testing

Run `npx playwright install chromium` once before the first local `npm run e2e`.

## Database

Requires Docker.

```bash
cp .env.example .env
npm run db:up
npm run db:generate
npm run db:deploy
```

The `preview` and `production` GitHub environments each need a `DATABASE_URL` secret. The DB Migration workflows run `prisma migrate deploy` against them on push to `dev` and `main`.

## Branches

- `dev`: default branch. All feature PRs target it.
- `main`: production. Updated by promoting `dev`.

Both are protected. PRs must pass `lint`, `prettier`, `tsc`, `build`, `test` and `e2e`.

See [CLAUDE.md](CLAUDE.md) for commit, branch and PR conventions.
