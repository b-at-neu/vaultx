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
| `npm run db:seed`                         | Fill it with demo data         |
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

After copying the file, fill in `BETTER_AUTH_SECRET` (generate one with `openssl rand -base64 32`). Set `CRON_SECRET` the same way; it authorizes the daily cron route.

### Seed data

`npm run db:seed` adds demo data dated around today. Sign in as `demo@vaultx.test`, or as `sam@vaultx.test` (a linked friend), with the password `vaultx-demo`.

The seed only runs against a local database and does nothing if the demo user exists. To start over, run `npm run db:reset`, then `npm run db:seed`.

The `preview` and `production` GitHub environments each need a `DATABASE_URL` secret. The DB Migration workflows run `prisma migrate deploy` against them on push to `dev` and `main`.

## Bypass login

For testing, the login page has a **Bypass Login** button that signs in as any existing user, or as a new random user with demo data, without a password. It is on locally, on the dev deployment and on PR previews, and off on Production. There is nothing to set: it is off when `VERCEL_ENV` is `production`, which Vercel sets while "Automatically expose System Environment Variables" is on (the default).

**Security:** the dev domain and PR previews share the preview database. Anyone who can open one of those URLs can sign in as any user in that database, and create users in it. Keep only test data there, or turn on Vercel Deployment Protection for preview deployments.

## Deployment

- `dev`: default branch. All feature PRs target it.
- `main`: production. Updated by promoting `dev`.

Both are protected. PRs must pass `lint`, `prettier`, `tsc`, `build`, `test` and `e2e`.

VaultX is hosted on Vercel through its Git integration.

| Environment | Branch      | URL                              | Vercel env scope       |
| ----------- | ----------- | -------------------------------- | ---------------------- |
| Production  | `main`      | `vaultx.benediktwinkler.dev`     | Production             |
| Dev         | `dev`       | `dev.vaultx.benediktwinkler.dev` | Preview, branch `dev`  |
| PR previews | PR branches | per-deploy `*.vercel.app`        | Preview (all branches) |

`vercel.json` only declares the daily cron (`/api/cron/daily`, 05:00 UTC). Vercel runs crons only on Production deployments, and authenticates them with `Authorization: Bearer <CRON_SECRET>`. The job creates due repeating payments and saves each new budget cycle's limit.

### Vercel setup (operator, one-time)

1. Import `b-at-neu/vaultx` in Vercel. Use the Next.js framework preset, the default build and output settings, and Node.js 24.x (matches `.nvmrc` and `engines`).
2. Settings → Git → set Production Branch to `main`.
3. Settings → Domains → add `vaultx.benediktwinkler.dev` and assign it to the Production environment (branch `main`). Add `dev.vaultx.benediktwinkler.dev` and assign it to Git branch `dev`.
4. Environment variables: add production values on **Production**. Add `dev` values on **Preview**, scoped to branch `dev`. Once #3 lands, this includes `DATABASE_URL` (production database vs. dev/preview database), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `CRON_SECRET` (per environment). PR previews share the Preview-wide values.

## Releasing

Promote `dev` to `main` to release:

1. Make sure `dev` is green (CI) and the `dev` deployment works on the dev domain.
2. Open a PR `dev` → `main` titled `Release YYYY-MM-DD`, listing the merged PRs (`gh pr create --base main --head dev`).
3. Required checks are `lint`, `prettier`, `tsc` and `build`. The Approval Check does not gate release PRs, since it is scoped to `dev`.
4. Merge with a **merge commit**, not squash, so `main` and `dev` share history and the next release diff stays clean.
5. On merge, Vercel deploys Production from `main`. Once #3 lands, `DB Migration (prod)` (`.github/workflows/db-migration-prod.yml`) applies pending migrations to the production database in parallel.
6. **Migrations must be backwards-compatible** (add first, remove in a later release). The deploy and the migration run at the same time, so the old code can briefly run against the new schema, and the new code against the old one.
7. Rollback: Vercel → Deployments → promote the previous production deployment ("Instant Rollback"). Migrations are not rolled back automatically.

See [CLAUDE.md](CLAUDE.md) for commit, branch and PR conventions, and [docs/ENGINEERING.md](docs/ENGINEERING.md) for how the code is written.
