# Engineering Patterns

How the code in this repository is written and structured. This is the source of truth for code; `CLAUDE.md` covers commits, branches, pull requests and process.

## 1. Where things go

```
app/
  ├── (routes)/          # route groups
  │   └── <route>/       # page.tsx, loading.tsx and the UI only this page uses
components/              # only components shared by more than one page
  ├── ui/                # shadcn components
  ├── forms/             # form-related components
  ├── layouts/           # layout components
  └── features/          # other shared components
types/                   # shapes shared by more than one component
lib/
  ├── db.ts              # Prisma client
  ├── validations.ts     # zod schemas and inferred types
  └── utils.ts           # utility functions
prisma/
  ├── schema.prisma      # Prisma schema
  ├── services/          # server actions, grouped by table (e.g. user.ts)
  └── data/              # data queries, grouped by table (e.g. user.ts)
tests/                   # all tests (see Tests)
```

UI used by only one page lives in that page's route folder and is built as part of the page's ticket, not a ticket of its own:

```
app/(app)/<route>/
  ├── page.tsx           # main page
  ├── loading.tsx        # skeletons for the page
  ├── profile-form.tsx   # example: a form on the page
  ├── xx-dialog.tsx      # example: a dialog on the page
  └── forms/             # only when there are a lot of forms (same for dialogs, actions, etc.)
      └── profile-form.tsx
```

- **Keep files flat in the route folder.** Add a subfolder only when there are many of one kind.
- **Default to server components.** Use `'use client'` only for interactivity, hooks and browser APIs.
- **Load data in server components, change it with server actions.**
- **API routes (`app/api/`) are only for external callers**, such as the cron job or a provider's webhook. The app never loads or changes its own data through them.

## 2. Server actions (`prisma/services/`)

**Order inside an action** (examples: `person.ts`, `recurring-payment.ts`, `transaction.ts`)

1. `const { user, db } = await requireUserDb();`
2. Check ids: `if (!z.uuid().safeParse(id).success) return { error: 'That person could not be found.' };`
3. `const parsed = parseInput(schema, input); if (isErrorType(parsed)) return parsed;`
4. Load the record with `where: { id, userId: user.id }` and return the not-found error.
5. Check the business rules, write, revalidate, return the record.

**Security**

- **Every function here is in a file with `'use server'` at the top and checks its caller first.** Functions for users check the session. Functions for the daily job check the cron secret, because no user is signed in when it runs. Only sign-in, sign-up and sign-out have nothing to check. Bypass login has no caller to check either, so both of its actions check `isBypassLoginEnabled()` first.
- **Validate every parameter again with the zod schema**, since client validation can be bypassed. Check ids with `z.uuid()`.
- **Ownership is always part of the query** (`userId: user.id`), including every related id the user submits.
- **Session expiry is handled once, globally**, by redirecting to sign-in.

**Input and result**

- **Pass the exact data shape the function needs** (e.g. `{ name, email }`), not `FormData`. Type it with the zod-inferred type, never `unknown`.
- **Always return `ErrorType | T`.** `ErrorType` (`{ error: string }`) is only for expected errors a user can cause and see: validation failures, not found, duplicate names. Callers handle the error before using the result.
- **Create, update and delete return the full record.**
- **Handle only errors that can actually occur at that point**, and rethrow what the action doesn't expect.
- **Write error messages inline where they are returned.** Not-found errors read "That X could not be found."

**Behavior**

- **Change one record with find, then `update` or `delete`.** `updateMany`/`deleteMany` is for several records.
- **Duplicate names are checked with a case-insensitive `findFirst`** that excludes the record itself on update.
- **Use the same mechanism for similar operations**, e.g. all session revocation through either Better Auth or Prisma.
- **Revalidate the most specific path that covers the change.** Data shown on one page uses that page, such as `revalidatePath('/profile')` for sessions. Data shown on several pages or in the header uses `revalidatePath('/', 'layout')`. The header's transaction dialog lists accounts, cards, people, categories and vendors, so changes to those use the layout.

## 3. Queries (`prisma/data/`)

- **`import 'server-only'` at the top of every file**, so queries never reach client code.
- **Queries only read.** Changes belong in server actions.
- **`listX(userId)` returns many, `getX` returns one record or a computed result, `requireX` redirects when missing.**
- **The first parameter is `userId`.** Queries don't read the session; `session.ts` is the exception.
- **Independent queries run in `Promise.all`.**
- **Filter `deletedAt: null` by hand on to-one relations.** The soft-delete extension only covers the model itself and to-many relations.
- **Everything a viewer may see of another user's transaction goes through `toViewerTransaction`.**
- **Total amounts with `totalByCurrency`**, never add across currencies.
- **Work out a state once, in the query**, such as whether a person is linked or invited. Each page writes its own text for it.
- **Pass records to client components as they are.** Don't filter fields or create separate client types for a user's own data. Two things never reach the browser: secrets such as session tokens, and another user's data that the viewer may not see.

## 4. Prisma

**Queries**

- **All database access goes through Prisma**, on the server, in `prisma/data/` or `prisma/services/`.
- **Import the shared `prisma` client directly** instead of passing clients or transactions as parameters.
- **Let the query do the work** with built-ins such as `upsert` and `orderBy`.
- **Rely on the default selection**, which is every field on the model. Use `select` or `include` only for more than that, such as relations.
- **Write queries inline**, with short argument objects on one line, and chain `.map()` on the result (`return db.session.findMany(...).map(...)`).

**Schema**

- **UUID v7 for all ids.**
- **`createdAt`, `updatedAt` and `deletedAt` go in one block at the bottom of every model.**
- **One shared enum for the same concept**, e.g. a single recurrence unit for budget periods.
- **Plain `@unique` / `@@unique` constraints.** Conditional uniqueness is enforced in application code.

**JSDoc**

- **Every function in `prisma/data/` and `prisma/services/` has a short one**: a summary line, one `@param` line per parameter and one `@returns` line. Say what each one is, not how the code works.

## 5. Pages

- **Page order** is `requireUser()`, data in `Promise.all`, `PageHeader`, optional `StatCard` row, content or `EmptyState`.
- **Every page has a `loading.tsx`** with skeletons, `role="status"` and an `aria-label`.
- **Check URL parameters with a zod schema and fall back to the default** (`home`, `budgets`). A parameter can also arrive as an array.
- **Filters and selections live in the URL**, changed with `replace` and `scroll: false`.

### Look

Pages use the same building blocks, so the same thing looks the same everywhere.

- **Use shadcn components wherever possible** and follow their patterns for composition.
- **Each page has one main action, in the primary color. All other buttons are outlined**, including the one that repeats the main action in an empty state. Destructive buttons, and quiet icon buttons inside rows and cards, are the exceptions.
- **The main action reads "Add …" and has the plus icon.**
- **Basically every button has a lucide icon.**
- **Edit with a pencil that opens the dialog. Delete is always inside that dialog**, never in the row, card or a menu.
- **All tables share one table component** (`DataTable`), so padding and headings match.
- **Cards share one padding, and pages one gap between sections.** `Card` sets `px-5 py-4` and `gap-3`, and `<main>` in the app layout sets `gap-4`, so pages add neither. Section titles are real headings.
- **Initials use one avatar component**: round for people, square for vendors.
- **Amounts in several currencies** show the main currency large and the others below as "plus €700.00 in EUR".
- **Say who owes in words** ("owes you", "you owe"), not only with a sign or color.
- **Months change with previous and next arrows.**

### Mobile first

Tailwind classes without a prefix apply to every screen size, and `sm:`, `md:` and `lg:` apply from that width up.

- **Write the phone layout first, without a prefix, then add to it for larger screens**: `grid gap-4 md:grid-cols-2`.
- **Don't use `max-sm:`, `max-md:` or similar.** They work backwards from the desktop layout.
- **`md:` is where the layout changes** (navigation, table columns, side-by-side panels). `sm:` is for small adjustments inside forms and dialogs, `lg:` for extra columns.
- **Tables keep only the key columns on phones.** Other columns use `hidden md:table-cell`, and what still matters moves under the name with `md:hidden`.
- **Nothing may scroll sideways at 360px.** Use `min-w-0` with `truncate` or `break-words` for long names.
- **Nothing depends on hover**, because phones don't have it.

## 6. Forms and dialogs

- **Every add and edit dialog is built from `FormDialog` and `FormDialogFooter`** (`components/forms/form-dialog.tsx`). `XDialog` renders `FormDialog`, which holds the open state; an inner `XForm` holds the form and ends with `FormDialogFooter`, which has Delete, Cancel and Save or Add. The form mounts on open, so it always starts fresh. One dialog handles both add and edit.
- **Edit with a pencil that opens the dialog; delete only from inside it.**
- **`useForm` + `zodResolver`, then `toastResult(result, { success })`, then close.**
- **Use server actions for form submissions.**
- **Name the handler `onSubmit`.**
- **Set `noValidate` on every form.** It turns off the browser's own checks. Without it, a field like `type="email"` shows the browser's popup and blocks the submit before zod runs, so our message never appears. zod still validates everything.
- **`DialogContent` scrolls by default** (`components/ui/dialog.tsx`), but only as a safety net for small screens and the on-screen keyboard. Most dialogs should fit without scrolling: ask only for what is needed, put short fields side by side from `sm:`, and keep help text to one line.
- **Cancel has `X`, Delete has `Trash2`, Save has `Check`, Add has `Plus`.**
- **Destructive actions, including sign out, use the destructive color.**

### Validation

- **Use [zod](https://zod.dev) for all validation**: forms, action inputs, URL parameters and external data.
- **All schemas live in `lib/validations.ts`**, with their inferred types exported next to them. Rules that several schemas share are at the top as fields (`nameField`, `amountField`), and the schemas follow below. A rule used once stays in its schema.
- **Client and server use the same schema**, so both validate identically.

## 7. Errors and pending state

- **One global error handler handles unexpected errors.** Pages don't have their own error pages, and components don't catch them. `try`/`finally` to reset state is fine.
- **Expected errors are returned as `ErrorType`** (see Server actions).
- **Only `lib/toast.ts` imports `sonner`.**
- **For a button that calls an action directly, track pending with `useState` + `try`/`finally`, not `useTransition`.** This covers buttons such as pause, decline and sign out; pending disables the button and shows the spinner. An unexpected error inside a transition replaces the whole page with the error screen; this way it shows a toast and the page stays. See `ConfirmDialog` and `PauseButton`. Forms use `formState.isSubmitting`, and `useTransition` stays right for navigation.

## 8. Reuse before writing

Look for an existing type, function, component or library built-in first.

| Need                    | Use                                       |
| ----------------------- | ----------------------------------------- |
| Show a date             | `FormattedDate`                           |
| Show initials           | `InitialsAvatar`                          |
| Show money              | `Money`, `CurrencyTotals`                 |
| Show a budget's status  | `BudgetBadge`                             |
| Enter an amount         | `AmountInput`                             |
| Confirm an action       | `ConfirmDialog`                           |
| Add or edit in a dialog | `FormDialog`, `FormDialogFooter`          |
| Submit a form           | `SubmitButton`                            |
| Change the month        | `MonthSwitcher`                           |
| Choose one option       | `ToggleGroup`                             |
| Show a removable tag    | `RemovableTag`                            |
| Show a table            | `DataTable`                               |
| Titled section card     | `SectionCard`                             |
| Loading placeholders    | `PageSkeleton` and `page-skeletons.tsx`   |
| Currency digits         | `digitsOf` in `lib/money.tsx`             |
| Choose a currency       | `CurrencySelect`                          |
| Name and amount rules   | the shared fields in `lib/validations.ts` |

## 9. Dates and money

- **Money is an integer in minor units**, `NaN` while a form field is empty.
- **Transaction dates are calendar days in UTC**, passed around as `YYYY-MM-DD`.
- **Known limit: "today" is the UTC day.** In Boston, a new month starts at 7 or 8 pm the evening before.

## 10. Types and exports

- **TypeScript strict mode, without `any`.** Type every prop and function parameter.
- **Don't type a parameter as `unknown`** unless it is completely unavoidable. Type it with what is expected and still validate it.
- **Reuse types; don't declare them in component files.** Start from the zod types in `lib/validations.ts`, the Prisma model types (`Pick<Vendor, 'id' | 'name'>`) or a query's exported result type (`ViewerTransaction`). A shape that none of these cover and that more than one component uses goes in `types/`. Props used once stay inline.
- **Use named exports.** Default exports are only for files where Next.js or a tool requires them (`page`, `layout`, `loading`, `error`, configs).
- **Export only what other files need**, e.g. for money: how to display a value and the value to do math on.

## 11. Code style

- **Use absolute imports (`@/...`) everywhere.**
- **Use functional components with hooks, and async/await over promises.**
- **Write an `if` or loop with a single statement on one line without curly braces**, and keep `try`/`catch` bodies to the minimum.
- **Separate important groups of lines in a function with a blank line.**
- **Inline what is used once**: values, functions, constants and result types. Extract them only when several files share them.
- **Extract a component or file only when it is reused**, and keep a feature in as few files as possible.
- **Keep components focused and composable.**
- **Combine near-duplicate constants, enums and types into one.**
- **Name things descriptively** (`sessions`, not `rows`; `minorUnitsToDecimalString`, not `fromMinorUnits`), and name files after the table or domain they cover.
- **Comment only what the code doesn't make obvious.** JSDoc on exported functions covers the rest.
- **Keep Tailwind classes few and simple**, and avoid custom CSS unless absolutely necessary.
- **Style for light and dark with Tailwind classes, not theme props.** Color tokens already change on their own (see Colors).
- **Use Next.js caching where it helps.**
- **Keep secrets in environment variables.**

## 12. Tests

All tests live in the root-level `tests/` folder and mirror the source path, with `.test.ts(x)` added to the file's name. Playwright specs live in `tests/e2e/` and use `.spec.ts`.

```
tests/
  ├── app/               # app/(app)/profile/profile-form.tsx → tests/app/(app)/profile/profile-form.test.tsx
  ├── components/        # components/layouts/user-menu.tsx → tests/components/layouts/user-menu.test.tsx
  ├── lib/               # lib/money.tsx → tests/lib/money.test.tsx
  ├── prisma/
  │   ├── data/          # prisma/data/user.ts → tests/prisma/data/user.test.ts
  │   └── services/      # prisma/services/user.ts → tests/prisma/services/user.test.ts
  └── e2e/               # tests/e2e/home.spec.ts
```

- **Test meaningful behavior, not everything.** Tests should generally stay under about 30% of the production code lines, as a soft limit.
- **Every implementation plan states the expected production and test line counts**, and explains any overshoot.

## 13. Colors

`app/globals.css` is the only file that defines colors. ESLint rejects Tailwind palette colors and color literals elsewhere.

Most names come in pairs: `bg-X` is the surface and `text-X-foreground` is the text on it. `background` and `foreground` are the page itself.

| Token                                                        | Use                                                  |
| ------------------------------------------------------------ | ---------------------------------------------------- |
| `background`, `foreground`                                   | page and normal text                                 |
| `card`, `card-foreground`                                    | cards                                                |
| `popover`, `popover-foreground`                              | menus, selects, popovers                             |
| `primary`, `primary-foreground`                              | brand, links, main actions                           |
| `secondary`, `secondary-foreground`                          | neutral badges                                       |
| `muted`, `muted-foreground`                                  | quiet surfaces; secondary text and neutral amounts   |
| `accent`, `accent-foreground`                                | hover, selected items, highlighted banners           |
| `destructive`, `destructive-foreground`, `destructive-muted` | you owe, over the limit, errors, destructive actions |
| `success`, `success-muted`                                   | money in, owed to you, on track                      |
| `warning`, `warning-muted`                                   | close to the limit, adjustments, overrides           |
| `info`, `info-muted`                                         | transfers                                            |
| `border`, `input`, `ring`                                    | borders, field borders, focus outline                |
| `overlay`                                                    | the dimmed page behind a dialog                      |
| `logo`, `logo-foreground`                                    | the VaultX logo, the same in light and dark          |

`chart-1` to `chart-5` and the `sidebar` tokens come with shadcn/ui and are not used yet.

- Status text: `text-success`. Badge: `<Badge variant="success">`, never color classes. There is a variant for each of the four status colors, plus `neutral`.
- Tokens carry their own dark value (`logo` is the same in both modes), so don't add `dark:` for color. Use `dark:` for anything else that depends on the theme.
- Every text and background pair needs a contrast of at least 4.5:1.
- Exception: `app/icon.svg` and `public/logo.svg` can't read CSS variables and hold the brand hex values.

## 14. Check before a pull request

- [ ] Every action checks the session, the ids and ownership, and returns the full record
- [ ] Every `'use server'` export checks its caller
- [ ] URL parameters are checked, including arrays
- [ ] The page has `loading.tsx`, an empty state, and was built phone first with no sideways scrolling at 360px
- [ ] Dialogs fit without scrolling where possible and scroll where not; every button has its icon
- [ ] No `try`/`catch` around unexpected errors
- [ ] Dates, money, initials and totals use the shared helpers
- [ ] No disabled placeholder or sample data without an open ticket for it
