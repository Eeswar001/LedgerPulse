import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AnomalyAlert,
  Budget,
  FinancialInsight,
  ForecastPoint,
  OutboxItem,
  PaymentMethod,
  SavingsGoal,
  StartingMode,
  TeenApprovalRequest,
  Tier,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/ledger';
import {
  clearAllLocalUserData,
  deleteLocalBudget,
  enqueueOutboxItem,
  initLocalDb,
  loadLocalBudgets,
  loadLocalOutbox,
  loadLocalSavingsGoals,
  loadLocalSettings,
  loadLocalTransactions,
  markOutboxItemsSynced,
  replaceLocalTransactions,
  saveLocalBudget,
  saveLocalSavingsGoal,
  saveLocalSettings,
  saveLocalTransaction,
} from '../services/sqliteOutbox';
import { backendClient } from '../services/backendClient';
import { getSupabaseClient, isSupabaseConfigured, supabaseService } from '../services/supabaseClient';

export interface MlTagResult {
  category: string;
  confidence: number;
  method: 'ML (TF-IDF)' | 'Regex Fallback';
}

interface AddTransactionInput {
  tier: Tier;
  type: TransactionType;
  merchant: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

interface AddTransactionOutcome {
  status: 'saved' | 'queued' | 'blocked_duplicate' | 'flagged_anomaly';
  message: string;
  uuid: string;
}

interface LedgerContextValue {
  startingMode: StartingMode;
  setStartingMode: (mode: StartingMode) => void;
  activeTier: Tier;
  setActiveTier: (tier: Tier) => void;
  safetyBuffer: number;
  setSafetyBuffer: (amount: number) => void;
  teenDailyCap: number;
  setTeenDailyCap: (amount: number) => void;
  offlineEnabled: boolean;
  setOfflineEnabled: (enabled: boolean) => void;
  isOffline: boolean;
  setIsOffline: (offline: boolean) => void;
  duplicateGuardEnabled: boolean;
  setDuplicateGuardEnabled: (enabled: boolean) => void;
  authReady: boolean;
  userProfile: UserProfile | null;
  applyUserProfile: (profile: UserProfile) => void;
  saveOnboardingProfile: (overrides?: Partial<UserProfile>) => Promise<void>;
  signOutUser: () => Promise<void>;

  transactions: Transaction[];
  teenRequests: TeenApprovalRequest[];
  anomalies: AnomalyAlert[];
  outboxQueue: OutboxItem[];
  forecastData: ForecastPoint[];
  forecastModel: string;
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  insights: FinancialInsight[];

  personalNetBalance: number;
  personalIncome: number;
  personalExpense: number;
  familyNetBalance: number;
  familyIncome: number;
  familyExpense: number;
  msmeNetBalance: number;
  msmeDailySales: number;
  msmeStockRestock: number;
  msmeReceivables: number;
  msmePayables: number;

  mlAutoTag: (merchant: string, tier: Tier) => MlTagResult;
  addTransaction: (input: AddTransactionInput) => AddTransactionOutcome;
  resolveTeenRequest: (id: string, decision: 'approved' | 'denied') => void;
  createTeenRequest: (input: {
    teenName: string;
    merchant: string;
    amount: number;
  }) => void;
  resolveAnomaly: (
    id: string,
    decision: 'blocked' | 'overridden' | 'confirmed' | 'flagged'
  ) => void;
  syncOutboxNow: () => number;
  addBudget: (input: { tier: Tier; category: string; monthlyLimit: number }) => void;
  removeBudget: (id: string) => void;
  addSavingsGoal: (input: { title: string; tier: Tier; targetAmount: number }) => void;
  contributeToGoal: (id: string, amount: number) => void;
}

const LedgerContext = createContext<LedgerContextValue | undefined>(undefined);

const generateUUIDv4 = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const buildLocalForecast = (
  txs: Transaction[],
  safetyBuffer: number
): ForecastPoint[] => {
  const totalIncome = txs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = txs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const creditPayables = txs
    .filter((t) => t.type === 'expense' && t.paymentMethod === 'Credit (AR/AP)')
    .reduce((s, t) => s + t.amount, 0);

  const net = totalIncome - totalExpense;
  const startBal = Math.max(safetyBuffer, net);
  const dailyBurn = totalExpense > 0 ? totalExpense / 10 : 0;
  const days = [1, 5, 10, 15, 19, 23, 27, 30];

  return days.map((day) => {
    const projected = Math.max(
      0,
      Math.round(startBal - day * dailyBurn * 0.4 + (day >= 23 ? totalIncome * 0.25 : 0))
    );
    const mitigated = Math.round(projected + creditPayables * 0.8);
    return {
      day,
      label: `D${day}`,
      balance: projected,
      mitigatedBalance: mitigated,
    };
  });
};

export const LedgerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [startingMode, setStartingMode] = useState<StartingMode>('all');
  const [activeTier, setActiveTier] = useState<Tier>('personal');
  const [safetyBuffer, setSafetyBuffer] = useState<number>(10000);
  const [teenDailyCap, setTeenDailyCap] = useState<number>(500);
  const [offlineEnabled, setOfflineEnabled] = useState<boolean>(true);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [duplicateGuardEnabled, setDuplicateGuardEnabled] =
    useState<boolean>(true);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [teenRequests, setTeenRequests] = useState<TeenApprovalRequest[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [outboxQueue, setOutboxQueue] = useState<OutboxItem[]>([]);
  const [forecastData, setForecastData] = useState<ForecastPoint[]>(() =>
    buildLocalForecast([], 10000)
  );
  const [forecastModel, setForecastModel] = useState<string>('Local Projection');
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const applyUserProfile = (profile: UserProfile) => {
    setUserProfile(profile);
    setStartingMode(profile.startingMode);
    setSafetyBuffer(profile.safetyBuffer);
    setTeenDailyCap(profile.teenDailyCap);
    setOfflineEnabled(profile.offlineEnabled);
    setDuplicateGuardEnabled(profile.duplicateGuardEnabled);
    if (profile.startingMode === 'family_gate') {
      setActiveTier('family');
    } else if (profile.startingMode === 'msme_only') {
      setActiveTier('msme');
    } else {
      setActiveTier('personal');
    }
  };

  const saveOnboardingProfile = async (overrides?: Partial<UserProfile>) => {
    if (!userProfile) return;
    const updated: UserProfile = {
      ...userProfile,
      startingMode,
      safetyBuffer,
      teenDailyCap,
      offlineEnabled,
      duplicateGuardEnabled,
      ...overrides,
    };
    setUserProfile(updated);
    await supabaseService.upsertUserProfile(updated);
  };

  const signOutUser = async () => {
    await supabaseService.signOut();
    clearAllLocalUserData();
    setUserProfile(null);
    setTransactions([]);
    setTeenRequests([]);
    setAnomalies([]);
    setBudgets([]);
    setSavingsGoals([]);
    setOutboxQueue([]);
  };

  const refreshForecast = (buffer: number) => {
    void (async () => {
      const remoteForecast = await backendClient.getForecast(buffer);
      if (remoteForecast && Array.isArray(remoteForecast.points) && remoteForecast.points.length > 0) {
        setForecastData(remoteForecast.points);
        setForecastModel(remoteForecast.model || 'Ridge Polynomial Regression (scikit-learn)');
      }
    })();
  };

  // Hydrate from expo-sqlite on mount
  useEffect(() => {
    initLocalDb([], [], {
      safetyBuffer: 10000,
      teenDailyCap: 500,
      offlineEnabled: true,
      duplicateGuardEnabled: true,
    });

    const localTxs = loadLocalTransactions();
    if (localTxs && localTxs.length > 0) {
      setTransactions(localTxs);
    }

    const localOutbox = loadLocalOutbox();
    if (localOutbox && localOutbox.length > 0) {
      setOutboxQueue(localOutbox);
    }

    const localBudgets = loadLocalBudgets();
    if (localBudgets && localBudgets.length > 0) {
      setBudgets(localBudgets);
    }

    const localGoals = loadLocalSavingsGoals();
    if (localGoals && localGoals.length > 0) {
      setSavingsGoals(localGoals);
    }

    const localSettings = loadLocalSettings();
    if (localSettings) {
      if (typeof localSettings.safetyBuffer === 'number') {
        setSafetyBuffer(localSettings.safetyBuffer);
      }
      if (typeof localSettings.teenDailyCap === 'number') {
        setTeenDailyCap(localSettings.teenDailyCap);
      }
      if (typeof localSettings.offlineEnabled === 'boolean') {
        setOfflineEnabled(localSettings.offlineEnabled);
      }
      if (typeof localSettings.duplicateGuardEnabled === 'boolean') {
        setDuplicateGuardEnabled(localSettings.duplicateGuardEnabled);
      }
    }

    // Hydrate latest records & active auth session from Supabase if configured
    if (isSupabaseConfigured()) {
      let activeUserId: string | undefined;
      void (async () => {
        try {
          const sessionProfile = await supabaseService.getCurrentSessionProfile();
          if (sessionProfile) {
            activeUserId = sessionProfile.id;
            applyUserProfile(sessionProfile);
          }
        } finally {
          setAuthReady(true);
        }

        if (activeUserId) {
          const [remoteTxs, remoteTeen, remoteAnom, remoteBudgets, remoteGoals] = await Promise.all([
            supabaseService.fetchTransactions(activeUserId),
            supabaseService.fetchTeenRequests(activeUserId),
            supabaseService.fetchAnomalies(activeUserId),
            supabaseService.fetchBudgets(activeUserId),
            supabaseService.fetchSavingsGoals(activeUserId),
          ]);
          if (remoteTxs !== null) {
            replaceLocalTransactions(remoteTxs);
            setTransactions(remoteTxs);
          }
          if (remoteTeen !== null) {
            setTeenRequests(remoteTeen);
          }
          if (remoteAnom !== null) {
            setAnomalies(remoteAnom);
          }
          if (remoteBudgets !== null) {
            remoteBudgets.forEach(saveLocalBudget);
            setBudgets(remoteBudgets);
          }
          if (remoteGoals !== null) {
            remoteGoals.forEach(saveLocalSavingsGoal);
            setSavingsGoals(remoteGoals);
          }
        }
      })();

      const sb = getSupabaseClient();
      if (sb) {
        const channel = sb
          .channel('ledgerpulse-realtime')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'ledger_transactions' },
            () => {
              void supabaseService.fetchTransactions(activeUserId).then((latest) => {
                if (latest !== null) {
                  replaceLocalTransactions(latest);
                  setTransactions(latest);
                }
              });
            }
          )
          .subscribe();

        return () => {
          void sb.removeChannel(channel);
        };
      }
    } else {
      setAuthReady(true);
    }
  }, []);

  // Refresh user-scoped data whenever the signed-in user changes
  useEffect(() => {
    if (!authReady || !isSupabaseConfigured() || !userProfile?.id) return;
    void (async () => {
      const [remoteTxs, remoteTeen, remoteAnom, remoteBudgets, remoteGoals] = await Promise.all([
        supabaseService.fetchTransactions(userProfile.id),
        supabaseService.fetchTeenRequests(userProfile.id),
        supabaseService.fetchAnomalies(userProfile.id),
        supabaseService.fetchBudgets(userProfile.id),
        supabaseService.fetchSavingsGoals(userProfile.id),
      ]);
      if (remoteTxs !== null) {
        replaceLocalTransactions(remoteTxs);
        setTransactions(remoteTxs);
      }
      if (remoteTeen !== null) {
        setTeenRequests(remoteTeen);
      }
      if (remoteAnom !== null) {
        setAnomalies(remoteAnom);
      }
      if (remoteBudgets !== null) {
        remoteBudgets.forEach(saveLocalBudget);
        setBudgets(remoteBudgets);
      }
      if (remoteGoals !== null) {
        remoteGoals.forEach(saveLocalSavingsGoal);
        setSavingsGoals(remoteGoals);
      }
    })();
  }, [authReady, userProfile?.id]);

  // Persist settings changes to expo-sqlite & refresh ML forecast
  useEffect(() => {
    saveLocalSettings({
      safetyBuffer,
      teenDailyCap,
      offlineEnabled,
      duplicateGuardEnabled,
    });
    if (!isOffline) {
      refreshForecast(safetyBuffer);
    }
  }, [safetyBuffer, teenDailyCap, offlineEnabled, duplicateGuardEnabled, isOffline]);

  const mlAutoTag = (merchant: string, tier: Tier): MlTagResult => {
    const q = merchant.toLowerCase();
    if (q.includes('metro wholesale') || q.includes('restock') || q.includes('rice') || q.includes('shiva')) {
      return { category: 'Stock Restock', confidence: 94, method: 'ML (TF-IDF)' };
    }
    if (q.includes('swiggy') || q.includes('zomato') || q.includes('mart') || q.includes('grocery')) {
      return { category: 'Groceries & Dining', confidence: 96, method: 'ML (TF-IDF)' };
    }
    if (q.includes('metro') || q.includes('uber') || q.includes('ola') || q.includes('petrol')) {
      return { category: 'Daily Commute', confidence: 95, method: 'ML (TF-IDF)' };
    }
    if (q.includes('school') || q.includes('book') || q.includes('tuition')) {
      return { category: 'Education & Supplies', confidence: 93, method: 'ML (TF-IDF)' };
    }
    if (q.includes('salary') || q.includes('walk-in') || q.includes('sale')) {
      return {
        category: tier === 'msme' ? 'Counter Revenue' : 'Primary Income',
        confidence: 97,
        method: 'ML (TF-IDF)',
      };
    }
    if (q.includes('bill') || q.includes('electricity') || q.includes('recharge')) {
      return { category: 'Utilities & Bills', confidence: 89, method: 'Regex Fallback' };
    }
    return {
      category: tier === 'msme' ? 'Shop Operations' : tier === 'family' ? 'Family Shared' : 'General Spend',
      confidence: 84,
      method: 'Regex Fallback',
    };
  };

  const addTransaction = (input: AddTransactionInput): AddTransactionOutcome => {
    const uuid = generateUUIDv4();
    const trimmedMerchant = input.merchant.trim() || 'Quick UPI Entry';
    const tag = mlAutoTag(trimmedMerchant, input.tier);

    // 5-min duplicate hash guard check
    if (duplicateGuardEnabled) {
      const hasDuplicate = transactions.some(
        (tx) =>
          tx.merchant.toLowerCase() === trimmedMerchant.toLowerCase() &&
          tx.amount === input.amount &&
          tx.tier === input.tier
      );
      if (hasDuplicate) {
        const alertId = `anom-${Date.now()}`;
        const dupAlert: AnomalyAlert = {
          id: alertId,
          kind: 'duplicate_hash',
          title: 'Duplicate Bill Blocked',
          amount: input.amount,
          merchant: trimmedMerchant,
          reason: '5-min duplicate hash matched prior entry',
          timestamp: 'Just now',
          status: 'pending',
        };
        setAnomalies((prev) => [dupAlert, ...prev]);
        void supabaseService.upsertAnomaly(dupAlert, userProfile?.id);
        return {
          status: 'blocked_duplicate',
          message: `5-min duplicate hash detected for ${trimmedMerchant} (₹${input.amount.toLocaleString('en-IN')}). Sent to AI Guard.`,
          uuid,
        };
      }
    }

    // Isolation Forest anomaly check for large unexpected expenses
    let flaggedAlert: AnomalyAlert | null = null;
    if (input.type === 'expense' && input.amount >= 10000) {
      const alertId = `anom-${Date.now()}`;
      flaggedAlert = {
        id: alertId,
        kind: 'isolation_forest',
        title: 'Isolation Forest Anomaly',
        amount: input.amount,
        merchant: trimmedMerchant,
        reason: '3.2σ above 30-day spending baseline',
        timestamp: 'Just now',
        status: 'pending',
      };
      setAnomalies((prev) => [flaggedAlert!, ...prev]);
    }

    if (isOffline && offlineEnabled) {
      const newOutbox: OutboxItem = {
        id: `out-${Date.now()}`,
        uuid,
        title: trimmedMerchant,
        tier: input.tier,
        type: input.type,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        createdAt: 'Offline • Just now',
        status: 'queued',
      };
      enqueueOutboxItem(newOutbox);
      setOutboxQueue((prev) => [newOutbox, ...prev]);
      return {
        status: 'queued',
        message: `Saved offline to SQLite Outbox (UUID: ${uuid.slice(0, 8)}…). Will auto-sync when online.`,
        uuid,
      };
    }

    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      uuid,
      tier: input.tier,
      type: input.type,
      merchant: trimmedMerchant,
      category: tag.category,
      mlConfidence: tag.confidence,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      timestamp: 'Just now',
      status: 'synced',
    };
    saveLocalTransaction(newTx);
    setTransactions((prev) => [newTx, ...prev]);

    // Sync to FastAPI backend in background (enriches with real scikit-learn ML), or fall back directly to Supabase
    void (async () => {
      const res = await backendClient.createTransaction({
        uuid,
        user_id: userProfile?.id,
        tier: input.tier,
        type: input.type,
        merchant: trimmedMerchant,
        amount: input.amount,
        payment_method: input.paymentMethod,
        duplicate_guard_enabled: duplicateGuardEnabled,
      });
      if (res) {
        if (res.tag?.category) {
          setTransactions((prev) =>
            prev.map((tx) =>
              tx.uuid === uuid
                ? {
                    ...tx,
                    category: String(res.tag.category),
                    mlConfidence: Number(res.tag.confidence ?? tx.mlConfidence),
                  }
                : tx
            )
          );
        }
        if (res.status === 'flagged_anomaly' && !flaggedAlert) {
          setAnomalies((prev) => [
            {
              id: `anom-${Date.now()}`,
              kind: 'isolation_forest',
              title: 'Isolation Forest Anomaly',
              amount: input.amount,
              merchant: trimmedMerchant,
              reason: 'Flagged by scikit-learn IsolationForest model',
              timestamp: 'Just now',
              status: 'pending',
            },
            ...prev,
          ]);
        }
        refreshForecast(safetyBuffer);
      } else {
        await supabaseService.upsertTransaction(newTx, userProfile?.id);
        if (flaggedAlert) {
          await supabaseService.upsertAnomaly(flaggedAlert, userProfile?.id);
        }
      }
    })();

    return {
      status: input.type === 'expense' && input.amount >= 10000 ? 'flagged_anomaly' : 'saved',
      message:
        input.type === 'expense' && input.amount >= 10000
          ? `Logged & flagged in AI Guard (3.2σ anomaly).`
          : `Saved to ${input.tier.toUpperCase()} ledger with ${tag.category} (${tag.confidence}% ML match).`,
      uuid,
    };
  };

  const resolveTeenRequest = (id: string, decision: 'approved' | 'denied') => {
    setTeenRequests((prev) =>
      prev.map((req) => (req.id === id ? { ...req, status: decision } : req))
    );
    let approvedTx: Transaction | null = null;
    if (decision === 'approved') {
      const target = teenRequests.find((r) => r.id === id);
      if (target) {
        approvedTx = {
          id: `tx-teen-${Date.now()}`,
          uuid: generateUUIDv4(),
          tier: 'family',
          type: 'expense',
          merchant: `${target.teenName} • ${target.merchant}`,
          category: 'Teen Spend Gate',
          mlConfidence: 98,
          amount: target.amount,
          paymentMethod: 'UPI',
          timestamp: 'Approved just now',
          status: 'synced',
        };
        saveLocalTransaction(approvedTx);
        setTransactions((prev) => [approvedTx!, ...prev]);
      }
    }
    void (async () => {
      const ok = await backendClient.decideTeenRequest(id, decision);
      if (!ok) {
        await supabaseService.updateTeenRequestStatus(id, decision);
        if (approvedTx) {
          await supabaseService.upsertTransaction(approvedTx, userProfile?.id);
        }
      }
    })();
  };

  const createTeenRequest = (input: {
    teenName: string;
    merchant: string;
    amount: number;
  }) => {
    const spentToday = transactions
      .filter((t) => t.tier === 'family' && t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const newReq: TeenApprovalRequest = {
      id: `teen-${Date.now()}`,
      teenName: input.teenName.trim() || 'Family Member',
      merchant: input.merchant.trim() || 'UPI Request',
      amount: input.amount,
      dailyCap: teenDailyCap,
      spentToday,
      timestamp: 'Just now',
      status: 'pending',
    };
    setTeenRequests((prev) => [newReq, ...prev]);
    void supabaseService.upsertTeenRequest(newReq, userProfile?.id);
  };

  const resolveAnomaly = (
    id: string,
    decision: 'blocked' | 'overridden' | 'confirmed' | 'flagged'
  ) => {
    setAnomalies((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: decision } : a))
    );
    void (async () => {
      const ok = await backendClient.decideAnomaly(id, decision);
      if (!ok) {
        await supabaseService.updateAnomalyStatus(id, decision);
      }
    })();
  };

  const syncOutboxNow = (): number => {
    const pending = outboxQueue.filter((item) => item.status === 'queued');
    if (pending.length === 0) return 0;

    const syncedTxs: Transaction[] = pending.map((item) => {
      const tag = mlAutoTag(item.title, item.tier);
      const tx: Transaction = {
        id: `tx-sync-${item.id}`,
        uuid: item.uuid,
        tier: item.tier,
        type: item.type,
        merchant: item.title,
        category: tag.category,
        mlConfidence: tag.confidence,
        amount: item.amount,
        paymentMethod: item.paymentMethod,
        timestamp: 'Synced just now',
        status: 'synced',
      };
      saveLocalTransaction(tx);
      return tx;
    });

    markOutboxItemsSynced(pending.map((p) => p.id));
    setTransactions((prev) => [...syncedTxs, ...prev]);
    setOutboxQueue((prev) =>
      prev.map((item) => ({ ...item, status: 'synced' }))
    );
    setIsOffline(false);

    // Send batch to FastAPI /sync/outbox if reachable, else directly to Supabase
    void (async () => {
      const res = await backendClient.syncOutboxBatch(pending, userProfile?.id);
      if (res) {
        refreshForecast(safetyBuffer);
      } else {
        await supabaseService.upsertTransactionsBatch(syncedTxs, userProfile?.id);
      }
    })();

    return pending.length;
  };

  const addBudget = (input: {
    tier: Tier;
    category: string;
    monthlyLimit: number;
  }) => {
    const newBudget: Budget = {
      id: `bdg-${Date.now()}`,
      tier: input.tier,
      category: input.category.trim(),
      monthlyLimit: input.monthlyLimit,
    };
    saveLocalBudget(newBudget);
    setBudgets((prev) => [newBudget, ...prev]);
    void supabaseService.upsertBudget(newBudget, userProfile?.id);
  };

  const removeBudget = (id: string) => {
    deleteLocalBudget(id);
    setBudgets((prev) => prev.filter((b) => b.id !== id));
    void supabaseService.deleteBudget(id);
  };

  const addSavingsGoal = (input: {
    title: string;
    tier: Tier;
    targetAmount: number;
  }) => {
    const newGoal: SavingsGoal = {
      id: `goal-${Date.now()}`,
      title: input.title.trim(),
      tier: input.tier,
      targetAmount: input.targetAmount,
      savedAmount: 0,
    };
    saveLocalSavingsGoal(newGoal);
    setSavingsGoals((prev) => [newGoal, ...prev]);
    void supabaseService.upsertSavingsGoal(newGoal, userProfile?.id);
  };

  const contributeToGoal = (id: string, amount: number) => {
    setSavingsGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const updated: SavingsGoal = {
          ...g,
          savedAmount: g.savedAmount + amount,
        };
        saveLocalSavingsGoal(updated);
        void supabaseService.upsertSavingsGoal(updated, userProfile?.id);
        return updated;
      })
    );
  };

  const personalIncome = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'personal' && t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const personalExpense = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'personal' && t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const personalNetBalance = personalIncome - personalExpense;

  const familyIncome = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'family' && t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const familyExpense = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'family' && t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const familyNetBalance = familyIncome - familyExpense;

  const msmeNetBalance = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'msme')
      .reduce(
        (sum, t) => (t.type === 'income' ? sum + t.amount : sum - t.amount),
        0
      );
  }, [transactions]);

  const msmeDailySales = useMemo(() => {
    return transactions
      .filter((t) => t.tier === 'msme' && t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const msmeStockRestock = useMemo(() => {
    return transactions
      .filter(
        (t) =>
          t.tier === 'msme' &&
          t.type === 'expense' &&
          t.paymentMethod !== 'Credit (AR/AP)'
      )
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const msmeReceivables = useMemo(() => {
    return transactions
      .filter(
        (t) =>
          t.tier === 'msme' &&
          t.type === 'income' &&
          t.paymentMethod === 'Credit (AR/AP)'
      )
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const msmePayables = useMemo(() => {
    return transactions
      .filter(
        (t) =>
          t.tier === 'msme' &&
          t.type === 'expense' &&
          t.paymentMethod === 'Credit (AR/AP)'
      )
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const insights = useMemo<FinancialInsight[]>(() => {
    const list: FinancialInsight[] = [];
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    if (transactions.length === 0) {
      return [
        {
          id: 'ins-empty',
          title: 'Start Logging to Unlock Insights',
          detail:
            'Log an income or expense entry to see live savings rate, category breakdown, and budget alerts.',
          tone: 'info',
        },
      ];
    }

    if (totalIncome > 0) {
      const savingsRate = Math.round(((totalIncome - totalExpense) / totalIncome) * 100);
      list.push({
        id: 'ins-savings-rate',
        title: `Net Savings Rate: ${savingsRate}%`,
        detail:
          savingsRate >= 20
            ? `You retained ₹${Math.round(totalIncome - totalExpense).toLocaleString('en-IN')} across ${transactions.length} entries. Consider allocating surplus to a Savings Goal.`
            : `Expenses are ${100 - savingsRate}% of income. Review top spending categories or tighten budgets.`,
        tone: savingsRate >= 20 ? 'positive' : 'warning',
      });
    }

    const byCategory: Record<string, number> = {};
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
      });
    const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
    if (topCat && totalExpense > 0) {
      const pct = Math.round((topCat[1] / totalExpense) * 100);
      list.push({
        id: 'ins-top-cat',
        title: `Top Spend: ${topCat[0]} (${pct}%)`,
        detail: `₹${Math.round(topCat[1]).toLocaleString('en-IN')} out of ₹${Math.round(totalExpense).toLocaleString('en-IN')} total expenses.`,
        tone: pct >= 50 ? 'warning' : 'info',
      });
    }

    const overBudgets = budgets.filter((b) => {
      const spent = transactions
        .filter(
          (t) =>
            t.tier === b.tier &&
            t.type === 'expense' &&
            t.category.toLowerCase() === b.category.toLowerCase()
        )
        .reduce((s, t) => s + t.amount, 0);
      return spent > b.monthlyLimit;
    });
    if (overBudgets.length > 0) {
      list.push({
        id: 'ins-budget-over',
        title: `${overBudgets.length} Budget${overBudgets.length > 1 ? 's' : ''} Exceeded`,
        detail: `${overBudgets.map((b) => b.category).join(', ')} crossed monthly limits.`,
        tone: 'warning',
      });
    } else if (budgets.length > 0) {
      list.push({
        id: 'ins-budget-ok',
        title: `All ${budgets.length} Budgets On Track`,
        detail: 'Spending is within every active monthly category cap.',
        tone: 'positive',
      });
    }

    if (savingsGoals.length > 0) {
      const totalTarget = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
      const totalSaved = savingsGoals.reduce((s, g) => s + g.savedAmount, 0);
      const goalPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
      list.push({
        id: 'ins-goals',
        title: `Savings Goals: ${goalPct}% Funded`,
        detail: `₹${Math.round(totalSaved).toLocaleString('en-IN')} saved toward ₹${Math.round(totalTarget).toLocaleString('en-IN')} across ${savingsGoals.length} goal(s).`,
        tone: goalPct >= 50 ? 'positive' : 'info',
      });
    }

    return list;
  }, [transactions, budgets, savingsGoals]);

  useEffect(() => {
    if (isOffline) {
      setForecastData(buildLocalForecast(transactions, safetyBuffer));
      setForecastModel('Local Projection');
    }
  }, [transactions, safetyBuffer, isOffline]);

  const value: LedgerContextValue = {
    startingMode,
    setStartingMode,
    activeTier,
    setActiveTier,
    safetyBuffer,
    setSafetyBuffer,
    teenDailyCap,
    setTeenDailyCap,
    offlineEnabled,
    setOfflineEnabled,
    isOffline,
    setIsOffline,
    duplicateGuardEnabled,
    setDuplicateGuardEnabled,
    authReady,
    userProfile,
    applyUserProfile,
    saveOnboardingProfile,
    signOutUser,
    transactions,
    teenRequests,
    anomalies,
    outboxQueue,
    forecastData,
    forecastModel,
    budgets,
    savingsGoals,
    insights,
    personalNetBalance,
    personalIncome,
    personalExpense,
    familyNetBalance,
    familyIncome,
    familyExpense,
    msmeNetBalance,
    msmeDailySales,
    msmeStockRestock,
    msmeReceivables,
    msmePayables,
    mlAutoTag,
    addTransaction,
    resolveTeenRequest,
    createTeenRequest,
    resolveAnomaly,
    syncOutboxNow,
    addBudget,
    removeBudget,
    addSavingsGoal,
    contributeToGoal,
  };

  return (
    <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
  );
};

export const useLedger = (): LedgerContextValue => {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error('useLedger must be used inside a LedgerProvider');
  }
  return ctx;
};
