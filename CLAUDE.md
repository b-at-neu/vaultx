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
- **Database**: Prisma ORM (planned, see issue #3; not installed yet)
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Language**: TypeScript (strict mode)

## Architecture & Patterns

### API Layer

- **NEVER use API routes** (`app/api/` directory)
- **ALWAYS use Server Actions** for data mutations
- **Use server components** for data fetching with Prisma calls
- Import Prisma queries from separate service/repository files

### Component Structure

- Components live in centralized `components/` directory
- Organize into subdirectories as needed:

```
components/
  ├── ui/           # shadcn components
  ├── forms/        # form-related components
  ├── layouts/      # layout components
  └── features/     # feature-specific shared components
```

- Keep components focused and composable and only add comments when necessary to explain complex logic

### TypeScript

- Use TypeScript strict mode
- Define proper types for all props and function parameters
- Avoid `any` type
- Prefer interfaces for complex component props
- Use Prisma-generated types where applicable

### Server Actions

- Define server actions in `prisma/services/`, organized approximately by table (e.g., `prisma/services/user.ts`)
- Always put the `'use server'` directive at the top of the file
- Include proper error handling and validation
- Always return `ErrorType | T` (the error type or the action's success type) instead of throwing for expected failures (validation errors, not found, etc.)
- Write the union directly in the signature — do not wrap it in a generic result alias like `ActionResult<T>`
- Callers must narrow the result and handle the error case before using the success value
- Write error messages inline where they are returned or thrown — do not extract them into separate constants
- Return typed responses

### Data Access

- All database operations go through Prisma
- Create service/repository files for complex queries
- Keep Prisma calls in server components or server actions only
- Never expose database calls to client components

### File Organization

```
app/
  ├── (routes)/           # route groups
components/               # shared components
lib/
  ├── db.ts              # Prisma client
  ├── validations.ts     # zod schemas and inferred types
  └── utils.ts           # utility functions
prisma/
  ├── schema.prisma      # Prisma schema
  ├── services/          # server actions, grouped by table (e.g. user.ts)
  └── data/              # data queries, grouped by table (e.g. user.ts)
tests/                    # all tests, loosely mirroring the source structure
```

### Data Queries

- Define Prisma data queries in `prisma/data/`, organized approximately by table (e.g., `prisma/data/user.ts`)
- Always put `import 'server-only'` at the top of the file so queries can never be bundled into client code
- Queries are read-only data access; mutations belong in server actions under `prisma/services/`

### Prisma Documentation

- Every function in `prisma/data/` and `prisma/services/` needs a minimal JSDoc
- One line per parameter (`@param`) and one for the return value (`@returns`), plus a short summary line
- Keep it terse — describe what each param/return is, not how the code works

### Testing

- All tests live in the root-level `tests/` folder — never next to the source file
- Mirror the source structure loosely (e.g., `prisma/services/user.ts` → `tests/prisma/services/user.test.ts`)
- Tests should generally stay under ~30% of the production code lines (a soft limit, not a hard cap) — keep them focused on meaningful behavior, not exhaustive

### Validation

- **ALWAYS use [zod](https://zod.dev)** for validation (forms, server action inputs, external data)
- **ALL schemas live in `lib/validations.ts`** — never define zod schemas inline in components, actions, or services
- Export inferred types from the schema (`z.infer<typeof schema>`) instead of hand-writing duplicate types
- Reuse the same schema on client and server so both sides validate identically

## Code Style Preferences

- Use named exports over default exports in all cases
- Use absolute imports (`@/...`) everywhere — never relative imports (`./`, `../`)
- Prefer functional components with hooks
- Use async/await over promises
- Implement proper loading and error states
- Use Tailwind classes, avoid custom CSS unless absolutely necessary
- Follow shadcn/ui patterns for component composition
- For single line loops or conditionals, do not use curly braces

## Best Practices

1. **Server vs Client Components**:
   - Default to server components
   - Only use `'use client'` when needed (interactivity, hooks, browser APIs)

2. **Data Fetching**:
   - Fetch data in server components
   - Use Prisma for all database queries
   - Implement proper error boundaries

3. **Forms**:
   - Use Server Actions for form submissions
   - Implement progressive enhancement
   - Add proper validation (client + server)

4. **Performance**:
   - Leverage Next.js caching strategies
   - Use `revalidatePath` or `revalidateTag` after mutations

5. **Security**:
   - Validate all inputs
   - Never expose sensitive data to client
   - Use environment variables for secrets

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
