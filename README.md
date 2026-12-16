# VaultX

Personal finance manager. Built with Next.js (App Router), TypeScript, Tailwind CSS and npm.

## Getting started

```bash
nvm use
npm ci
npm run dev
```

## Scripts

| Script                                    | Purpose                      |
| ----------------------------------------- | ---------------------------- |
| `npm run dev`                             | Start dev server (Turbopack) |
| `npm run build`                           | Production build             |
| `npm run eslint:check` / `eslint:fix`     | Lint                         |
| `npm run prettier:check` / `prettier:fix` | Format                       |
| `npm run tsc:check`                       | Type check                   |

## Branches

- `dev`: default branch. All feature PRs target it.
- `main`: production. Updated by promoting `dev`.

Both are protected. PRs must pass `lint`, `prettier`, `tsc` and `build`.

See [CLAUDE.md](CLAUDE.md) for commit, branch and PR conventions.
