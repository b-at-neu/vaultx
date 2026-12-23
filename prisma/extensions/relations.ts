import type { Prisma } from '@/prisma/generated/client';

type ModelName = Prisma.ModelName;

// All models are audited by default; only these are excluded.
const NON_AUDITED_MODELS = ['User', 'Session', 'AuthAccount', 'Verification'] as const satisfies readonly ModelName[];
type NonAuditedModel = (typeof NON_AUDITED_MODELS)[number];
export type AuditedModel = Exclude<ModelName, NonAuditedModel>;

export interface Relation {
  target: AuditedModel;
  list: boolean;
  /** Whether reads hide soft-deleted rows behind this relation. */
  filtered: boolean;
}

const many = (target: AuditedModel): Relation => ({ target, list: true, filtered: true });
const one = (target: AuditedModel): Relation => ({ target, list: false, filtered: false });

/**
 * Tells whether a model carries audit columns and soft delete.
 *
 * @param model - A Prisma model name.
 * @returns True for all models except the non-audited exceptions.
 */
export function isAudited(model: string): model is AuditedModel {
  return !(NON_AUDITED_MODELS as readonly string[]).includes(model);
}

// [prefix, AuditedModel, ...extra named fields] — prefix+Created/Updated/Deleted auto-generated; add a row whenever schema.prisma gains a model or relation.
const USER_RELATIONS: Array<[string, AuditedModel, ...string[]]> = [
  ['persons', 'Person', 'ownedPersons', 'linkedPersons'],
  ['categories', 'Category', 'categories'],
  ['vendors', 'Vendor', 'vendors'],
  ['accounts', 'Account', 'accounts'],
  ['cards', 'Card', 'cards'],
  ['transactions', 'Transaction', 'transactions'],
  ['transactionSplits', 'TransactionSplit'],
  ['recurringPayments', 'RecurringPayment', 'recurringPayments'],
  ['budgets', 'Budget', 'budgets'],
  ['budgetHistories', 'BudgetHistory'],
];

const userRelations: Record<string, Relation> = {};
for (const [prefix, target, ...named] of USER_RELATIONS) {
  for (const field of named) userRelations[field] = many(target);
  userRelations[`${prefix}Created`] = many(target);
  userRelations[`${prefix}Updated`] = many(target);
  userRelations[`${prefix}Deleted`] = many(target);
}

// Hand-kept: update when schema.prisma gains a relation (a missed filtered list silently leaks deleted rows).
export const RELATIONS: Partial<Record<ModelName, Record<string, Relation>>> = {
  User: userRelations,
  Person: { paidTransactions: many('Transaction'), splits: many('TransactionSplit') },
  Category: { splits: many('TransactionSplit'), budgets: many('Budget') },
  Vendor: { transactions: many('Transaction') },
  Account: { cards: many('Card'), transactions: many('Transaction'), incomingTransfers: many('Transaction') },
  Card: { transactions: many('Transaction') },
  Transaction: {
    paidBy: one('Person'),
    vendor: one('Vendor'),
    card: one('Card'),
    account: one('Account'),
    toAccount: one('Account'),
    recurringPayment: one('RecurringPayment'),
    splits: many('TransactionSplit'),
  },
  TransactionSplit: {
    transaction: one('Transaction'),
    person: one('Person'),
    categories: { target: 'Category', list: true, filtered: false },
  },
  RecurringPayment: { transactions: many('Transaction') },
  Budget: { category: one('Category'), history: many('BudgetHistory') },
  BudgetHistory: { budget: one('Budget') },
};
