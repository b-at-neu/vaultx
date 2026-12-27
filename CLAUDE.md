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

## Architecture & Patterns

See [docs/ENGINEERING.md](docs/ENGINEERING.md) for the patterns inside actions, queries, pages, forms and dialogs.

### API Layer

- **NEVER load or change the app's own data through API routes** (`app/api/`); they are only for external callers such as the cron job or provider webhooks
- **ALWAYS use Server Actions** for data mutations
- **Use server components** for data fetching with Prisma calls
- Import Prisma queries from separate service/repository files

### Component Structure

- `components/` is only for components shared by more than one page:

```
components/
  ├── ui/           # shadcn components
  ├── forms/        # form-related components shared across pages
  ├── layouts/      # layout components
  └── features/     # other components shared across pages
```

- UI used by only one page lives in that page's route folder and is built as part of the page's ticket, not a ticket of its own:

```
app/(app)/<route>/
  ├── page.tsx           # main page
  ├── loading.tsx        # skeletons for the page
  ├── profile-form.tsx   # example: a form on the page
  ├── xx-dialog.tsx      # example: a dialog on the page
  └── forms/             # only when there are a lot of forms (same for dialogs, actions, etc.)
      └── profile-form.tsx
```

- Keep files flat in the route folder; add a subfolder only when there are many of one kind
- Every page has skeletons in `loading.tsx` in its route folder
- Keep components focused and composable and only add comments when necessary to explain complex logic

### UI

- Use shadcn components wherever possible
- Use lucide icons; basically every button has one
- Destructive actions (including sign out) use the destructive color
- Everything must be mobile friendly: write the phone layout first and add `sm:`, `md:` and `lg:` for larger screens
- Keep Tailwind classes to the absolute minimum and as simple as possible

### Error Handling

- One global error handler handles actual exceptions; pages do not have their own error pages
- Do not catch unexpected errors in individual components
- Expected errors are returned as `ErrorType` (see Server Actions)

### TypeScript

- Use TypeScript strict mode
- Define proper types for all props and function parameters
- Avoid `any` type
- Define props inline; a shape used by more than one component moves to `types/`, unless a zod, Prisma or query type already covers it
- Do not type a parameter as `unknown` unless it is completely unavoidable; type it with what is expected and still validate it
- Re-use existing types wherever possible, especially the types inferred from zod schemas
- Use Prisma-generated types where applicable

### Server Actions

- Define server actions in `prisma/services/`, organized approximately by table (e.g., `prisma/services/user.ts`)
- Always put the `'use server'` directive at the top of the file
- Include proper error handling and validation
- Always return `ErrorType | T` (the error type or the action's success type)
- `ErrorType` (`{ error: string }`) is only for expected errors a user can cause and see (validation failures, not found, duplicate name)
- Unexpected failures are not returned as `ErrorType`; they are left to the global error handler
- Handle session expiry once, globally, by redirecting to sign-in
- Handle only errors that can actually occur at that point
- Callers narrow the result and handle the error case before using the success value
- Write error messages inline where they are returned
- Pass each function the exact data shape it needs (e.g. `{ name, email }`), not `FormData`
- Re-validate every parameter with the zod schema inside the action, since client validation can be bypassed
- Use the same mechanism for similar operations (e.g. all session revocation through either Better Auth or Prisma)
- Return typed responses
- Every create, update and delete function returns the object it created, updated or deleted

### Data Access

- All database operations go through Prisma
- Create service/repository files for complex queries
- Keep Prisma calls in server components or server actions only
- Keep database calls on the server
- Import the shared `prisma` client directly instead of passing clients or transactions as parameters
- Use Prisma built-ins (`upsert`, `orderBy`) to do the work in the query
- Rely on the default selection (every field on the model); only define `select` or `include` when more than the model's own fields are needed, such as relations
- Keep Prisma calls simple, e.g. do not use `updateMany` to update one record: find it, update it and return it
- Chain `.map()` inline on the query (`return db.session.findMany(...).map(...)`)

### Prisma Schema

- Use UUID v7 for all ids
- Put `createdAt`, `updatedAt` and `deletedAt` in one trailing block at the bottom of every model
- Use one shared enum for concepts that are the same (e.g. a single recurrence unit for budget periods)
- Use plain `@unique` / `@@unique` constraints and enforce conditional uniqueness in application code

### File Organization

```
app/
  ├── (routes)/           # route groups
  │   └── <route>/        # page.tsx, loading.tsx and the UI only this page uses
components/               # shared components
types/                    # frequently used interfaces
lib/
  ├── db.ts              # Prisma client
  ├── validations.ts     # zod schemas and inferred types
  └── utils.ts           # utility functions
prisma/
  ├── schema.prisma      # Prisma schema
  ├── services/          # server actions, grouped by table (e.g. user.ts)
  └── data/              # data queries, grouped by table (e.g. user.ts)
tests/                    # all tests (see Testing for the structure)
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

- All tests live in the root-level `tests/` folder, separate from the source files
- Mirror the top-level source folders, one subfolder each, with the source file's name plus `.test.ts(x)`
- Playwright end-to-end specs live in `tests/e2e/` and use `.spec.ts`

```
tests/
  ├── app/               # page and route tests            (app/(app)/profile/profile-form.tsx → tests/app/(app)/profile/profile-form.test.tsx)
  ├── components/        # component tests                 (components/layouts/user-menu.tsx → tests/components/layouts/user-menu.test.tsx)
  ├── lib/               # utilities, validations, toasts  (lib/money.tsx → tests/lib/money.test.tsx)
  ├── prisma/
  │   ├── data/          # query tests                     (prisma/data/user.ts → tests/prisma/data/user.test.ts)
  │   └── services/      # server action tests             (prisma/services/user.ts → tests/prisma/services/user.test.ts)
  └── e2e/               # Playwright specs                (tests/e2e/home.spec.ts)
```

- Tests should generally stay under ~30% of the production code lines (a soft limit, not a hard cap) — focus on meaningful behavior, not exhaustive coverage
- Follow that limit without being asked: every implementation plan states the expected production and test line counts, and explains any overshoot

### Validation

- **ALWAYS use [zod](https://zod.dev)** for validation (forms, server action inputs, external data)
- **ALL schemas live in `lib/validations.ts`**, and components, actions and services import them from there
- Export inferred types from the schema (`z.infer<typeof schema>`) instead of hand-writing duplicate types
- Reuse the same schema on client and server so both sides validate identically

## Code Style Preferences

- Use named exports; use default exports only where Next.js or a tool requires them
- Use absolute imports (`@/...`) everywhere
- Prefer functional components with hooks
- Use async/await over promises
- Implement proper loading states; errors are left to the global error handler
- Use Tailwind classes, avoid custom CSS unless absolutely necessary
- Set theme-dependent styling with Tailwind classes (e.g. `dark:`) instead of passing theme props
- Follow shadcn/ui patterns for component composition
- Write `if` statements and loops with a single statement on one line without curly braces, and keep `try`/`catch` bodies to the minimum
- Add line breaks within functions to separate important groups of lines
- Write Prisma queries as inline as possible, with short argument objects on a single line

### Keep Code Minimal

- Define constants and result types inline where they are used; extract them only when several files share them (for props, see TypeScript)
- Inline single-use values and functions at the call site
- Export only what other files need (e.g. for money: how to display a value and the value to do math on)
- Name things descriptively (`sessions`, not `rows`; `minorUnitsToDecimalString`, not `fromMinorUnits`) and name files after the table or domain they cover
- Extract a component or file only when it is reused, and consolidate a feature into as few files as possible
- Combine near-duplicate constants, enums and types into one
- Reuse existing types, functions and library built-ins before writing new ones
- Add a comment only when the logic is not obvious from the code; JSDoc on exported functions covers the rest

### Scope and Process

- Keep each PR to the scope of its ticket (no unrelated lockfile, whitespace or config changes)
- Start the app locally and confirm it boots before opening a PR
- Keep the PR description in sync with the final code

## Best Practices

1. **Server vs Client Components**:
   - Default to server components
   - Only use `'use client'` when needed (interactivity, hooks, browser APIs)

2. **Data Fetching**:
   - Fetch data in server components
   - Use Prisma for all database queries
   - Leave exceptions to the global error handler

3. **Forms**:
   - Use Server Actions for form submissions
   - Implement progressive enhancement
   - Add proper validation (client + server)

4. **Performance**:
   - Leverage Next.js caching strategies
   - Revalidate the most specific path after mutations; use `revalidatePath('/', 'layout')` when the data appears on several pages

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
