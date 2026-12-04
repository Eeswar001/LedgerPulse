import { Budget, OutboxItem, SavingsGoal, Transaction } from '../types/ledger';

export interface LocalSettings {
  safetyBuffer: number;
  teenDailyCap: number;
  offlineEnabled: boolean;
  duplicateGuardEnabled: boolean;
}

export const initLocalDb = (
  _seedTransactions: Transaction[],
  _seedOutbox: OutboxItem[],
  _defaultSettings: LocalSettings
): void => {};

export const loadLocalTransactions = (): Transaction[] | null => null;
export const saveLocalTransaction = (_tx: Transaction): void => {};
export const replaceLocalTransactions = (_txs: Transaction[]): void => {};
export const loadLocalOutbox = (): OutboxItem[] | null => null;
export const enqueueOutboxItem = (_item: OutboxItem): void => {};
export const markOutboxItemsSynced = (_ids: string[]): void => {};
export const loadLocalSettings = (): Partial<LocalSettings> | null => null;
export const saveLocalSettings = (_settings: LocalSettings): void => {};
export const loadLocalBudgets = (): Budget[] | null => null;
export const saveLocalBudget = (_b: Budget): void => {};
export const deleteLocalBudget = (_id: string): void => {};
export const loadLocalSavingsGoals = (): SavingsGoal[] | null => null;
export const saveLocalSavingsGoal = (_g: SavingsGoal): void => {};
export const clearAllLocalUserData = (): void => {};

export const authStorage = {
  getItem: (key: string): string | null => {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch {
      // No-op
    }
  },
  removeItem: (key: string): void => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      // No-op
    }
  },
};
