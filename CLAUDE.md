# Claude Instructions for VaultX

## Commit & Branch Naming Conventions

### Commits

- **Format**: `#XXX commit message in lowercase imperative mood`
- **Examples**:
  - `#123 add user authentication flow`
  - `#456 fix navigation menu overflow`
  - `#789 refactor payment processing logic`
- **Rules**:
  - Always prefix with issue number
  - Use lowercase only
  - Use imperative mood (add, fix, refactor, not added, fixed, refactored)
  - No colon after issue number
  - Always include `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` trailer
  - **Commit frequently** — each logical unit of work (type changes, migration, service updates, UI changes) should be its own commit rather than one large commit at the end

### Branches

- **Format**: `XXX-ticket-name-in-kebab-case`
- **Examples**:
  - `123-add-user-authentication`
  - `456-fix-navigation-overflow`
  - `789-refactor-payment-processing`

### Pull Requests

- **Format**: `#XXX Ticket Name In Title Case`
- **Examples**:
  - `#123 Add User Authentication`
  - `#456 Fix Navigation Overflow`
  - `#789 Refactor Payment Processing`
- **Assignees**: Always assign `b-at-neu`
- **Issue Linking**: Use `Closes #XXX` for the primary issue. Use plain `#XXX` mentions for related issues — GitHub only recognises `closes`/`fixes`/`resolves` as closing keywords; phrases like "Part of" and "Blocks" are informational only and do not create development links

### Issue Lifecycle

When asked to work on a ticket:

1. **Assign the issue** to the user using `gh issue edit XXX --add-assignee "@me"`
2. **When opening a PR**, always include `Closes #XXX` in the PR body — GitHub will close the issue automatically on merge

## Tech Stack

- **Framework**: Next.js with App Router
- **Database**: Prisma ORM
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Icons**: lucide
- **Language**: TypeScript (strict mode)

## Code

[docs/ENGINEERING.md](docs/ENGINEERING.md) is the source of truth for how code is written: file structure, server actions, queries, Prisma, pages, forms, errors, types, style, tests and colors. Follow it for every change, and update it when a pattern changes.

@docs/ENGINEERING.md

## Scope and Process

- Keep each PR to the scope of its ticket (no unrelated lockfile, whitespace or config changes)
- Start the app locally and confirm it boots before opening a PR
- Keep the PR description in sync with the final code

## Claude-Specific Rules

### Pre-Push Checks

Before pushing, always run these locally and fix any failures before pushing:

```bash
npm run eslint:check
npm run prettier:fix
npm run tsc:check
npm run build
```

CI runs all four checks (`lint`, `prettier`, `tsc`, `build`) and they are required to merge.

### Branches

- `dev` is the default branch. All PRs target `dev`, never `main`.
- `main` is production and is only updated by promoting `dev`.

### Merge Conflicts

- When resolving merge conflicts, preserve features from both sides unless one side is clearly superseded

### File Editing

- Prefer editing existing files over creating new ones

### Worktrees

- **Always use git worktrees** when working on a feature branch to avoid branch switching issues
- Use `isolation: "worktree"` when spawning agents so each agent works in an isolated copy of the repo
- This prevents conflicts when multiple branches are being worked on simultaneously
