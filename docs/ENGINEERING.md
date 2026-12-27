# Engineering Patterns

How the code in this repository is structured. It extends `CLAUDE.md` and does not repeat the rules there.

Rules marked **Decide** are proposals that still need a decision. The others describe how most of the code already works; #178 and #179 track the places that do not follow them yet.

## 1. Server actions (`prisma/services/`)

**Order inside an action** (examples: `person.ts`, `recurring-payment.ts`, `transaction.ts`)

1. `const { user, db } = await requireUserDb();`
2. Check ids: `if (!z.uuid().safeParse(id).success) return { error: 'That person could not be found.' };`
3. `const parsed = parseInput(schema, input); if (isErrorType(parsed)) return parsed;`
4. Load the record with `where: { id, userId: user.id }` and return the not-found error.
5. Check the business rules, write, revalidate, return the record.

**Rules**

- **Type inputs with the zod-inferred type, never `unknown`.**
- **Check ids with `z.uuid()`.**
- **Create, update and delete return the full record.**
- **Change one record with find, then `update` or `delete`.** `updateMany`/`deleteMany` is for several records.
- **Revalidate the most specific path that covers the change.** Data shown on one page uses that page, such as `revalidatePath('/profile')` for sessions. Data shown on several pages or in the header uses `revalidatePath('/', 'layout')`. The header's transaction dialog lists accounts, cards, people, categories and vendors, so changes to those use the layout.
- **Not-found errors read "That X could not be found."**
- **Duplicate names are checked with a case-insensitive `findFirst`** that excludes the record itself on update.
- **Ownership is always part of the query** (`userId: user.id`), including every related id the user submits.
- **Decide: functions without a session check don't belong in a `'use server'` file.** Helpers that only the daily job uses go in `prisma/jobs/`.

## 2. Queries (`prisma/data/`)

- **`listX(userId)` returns many, `getX` returns one record or a computed result, `requireX` redirects when missing.**
- **The first parameter is `userId`.** Queries don't read the session; `session.ts` is the exception.
- **Independent queries run in `Promise.all`.**
- **Filter `deletedAt: null` by hand on to-one relations.** The soft-delete extension only covers the model itself and to-many relations.
- **Everything a viewer may see of another user's transaction goes through `toViewerTransaction`.**
- **Total amounts with `totalByCurrency`**, never add across currencies.
- **Decide: pass client components only the fields they use.** Everything passed to a `'use client'` component is sent to the browser, even if it is never shown. A query may load the full record on the server; the page then passes on only what the component needs, for example `{ id, name }`.

## 3. Pages

- **Page order** is `requireUser()`, data in `Promise.all`, `PageHeader`, optional `StatCard` row, content or `EmptyState`.
- **Use `requireUser()`.**
- **Every page has a `loading.tsx`** with `role="status"` and an `aria-label`.
- **Check URL parameters with a zod schema and fall back to the default** (`home`, `budgets`). A parameter can also arrive as an array.
- **Filters and selections live in the URL**, changed with `replace` and `scroll: false`.

## 4. Forms and dialogs

- **`XDialog` holds `open`; an inner `XForm` holds the form.** The form mounts on open, so it always starts fresh. One dialog handles both add and edit.
- **`useForm` + `zodResolver`, then `toastResult(result, { success })`, then close.**
- **Name the handler `onSubmit`**.
- **Decide: set `noValidate` on every form.** It turns off the browser's own checks. Without it, a field like `type="email"` shows the browser's popup and blocks the submit before zod runs, so our message never appears. zod still validates everything.
- **Decide: make `DialogContent` scroll by default** in `components/ui/dialog.tsx`. Long dialogs are otherwise cut off on phones.
- **Cancel has `X`, Delete has `Trash2`, Save has `Check`, Add has `Plus`.**
- **Destructive actions use the destructive color.**

## 5. Errors and pending state

- **No `try`/`catch` for unexpected errors in components.** `try`/`finally` to reset state is fine.
- **Only `lib/toast.ts` imports `sonner`.**
- **Decide: for a button that calls an action directly, track pending with `useState` + `try`/`finally`, not `useTransition`.** This covers buttons such as pause, decline and sign out; pending disables the button and shows the spinner. An unexpected error inside a transition replaces the whole page with the error screen; this way it shows a toast and the page stays. `ConfirmDialog` and `PauseButton` already do this. Forms use `formState.isSubmitting`, and `useTransition` stays right for navigation.
- **An action rethrows what it doesn't expect.**

## 6. Reuse before writing

| Need                   | Use                                            |
| ---------------------- | ---------------------------------------------- |
| Show a date            | `FormattedDate`                                |
| Show initials          | `PersonAvatar`                                 |
| Show money             | `Money`, `CurrencyTotals`                      |
| Currency digits        | one exported lookup in `lib/money.tsx`         |
| Name and amount fields | one shared schema each in `lib/validations.ts` |

## 7. Dates and money

- **Money is an integer in minor units**, `NaN` while a form field is empty.
- **Transaction dates are calendar days in UTC**, passed around as `YYYY-MM-DD`.
- **Known limit: "today" is the UTC day.** In Boston, a new month starts at 7 or 8 pm the evening before.

## 8. Types, exports and tests

- **Reuse types; don't declare them in component files.** Start from the zod types in `lib/validations.ts`, the Prisma model types (`Pick<Vendor, 'id' | 'name'>`) or a query's exported result type (`ViewerTransaction`). A shape that none of these cover and that more than one component uses goes in `types/`. Props used once stay inline.
- **Default exports only where Next.js or a tool requires them** (`page`, `layout`, `loading`, `error`, configs).
- **API routes are only for external callers**, such as the cron job or a provider's webhook. The app never loads its own data through them.
- **Tests mirror the source path.**

## 9. Colors

`app/globals.css` is the only file that defines colors. ESLint rejects Tailwind palette colors and color literals elsewhere.

| Token              | Meaning                                              |
| ------------------ | ---------------------------------------------------- |
| `success`          | money in, owed to you, on track                      |
| `destructive`      | you owe, over the limit, errors, destructive actions |
| `warning`          | close to the limit, adjustments, overrides           |
| `info`             | transfers                                            |
| `primary`          | brand, links, main actions                           |
| `muted-foreground` | secondary text, neutral amounts                      |

- Text: `text-success`. Badge: `bg-success-muted text-success`. The same shape works for all four status colors.
- Tokens carry their own dark value, so don't add `dark:` for color.
- Every text and background pair needs a contrast of at least 4.5:1.
- Exception: `app/icon.svg` and `public/logo.svg` can't read CSS variables and hold the brand hex values.

## 10. Check before a pull request

- [ ] Every action checks the session, the ids and ownership, and returns the full record
- [ ] No `'use server'` export without a session check
- [ ] URL parameters are checked, including arrays
- [ ] The page has `loading.tsx`, an empty state, and no sideways scrolling at 360px
- [ ] Dialogs scroll on a phone; every button has its icon
- [ ] No `try`/`catch` around unexpected errors
- [ ] Dates, money, initials and totals use the shared helpers
- [ ] No disabled placeholder or sample data without an open ticket for it
