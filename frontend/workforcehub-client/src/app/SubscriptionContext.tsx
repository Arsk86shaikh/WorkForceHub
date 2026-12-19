import { useState, type ReactNode } from 'react';
import {
  SUBSCRIPTION_PLANS,
  SubscriptionContext,
  type BillingCycle,
  type PlanId,
} from './appPreferences';

interface SubscriptionState {
  planId: PlanId;
  billingCycle: BillingCycle;
  updatedAtIso: string;
}

const STORAGE_KEY = 'workaxis_subscription';

const DEFAULT_STATE: SubscriptionState = {
  planId: 'professional',
  billingCycle: 'monthly',
  updatedAtIso: new Date().toISOString(),
};

function readInitialSubscription(): SubscriptionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SubscriptionState>;
      if (
        (parsed.planId === 'starter' ||
          parsed.planId === 'professional' ||
          parsed.planId === 'enterprise') &&
        (parsed.billingCycle === 'monthly' || parsed.billingCycle === 'annual')
      ) {
        return {
          planId: parsed.planId,
          billingCycle: parsed.billingCycle,
          updatedAtIso: parsed.updatedAtIso || DEFAULT_STATE.updatedAtIso,
        };
      }
    }
  } catch {
    // Ignore storage access failures.
  }
  return DEFAULT_STATE;
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SubscriptionState>(readInitialSubscription);

  const persist = (next: SubscriptionState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage access failures.
    }
  };

  const plan =
    SUBSCRIPTION_PLANS.find((item) => item.id === state.planId) ?? SUBSCRIPTION_PLANS[1];

  return (
    <SubscriptionContext.Provider
      value={{
        planId: state.planId,
        plan,
        billingCycle: state.billingCycle,
        updatedAtIso: state.updatedAtIso,
        setPlan: (nextPlanId) =>
          persist({
            ...state,
            planId: nextPlanId,
            updatedAtIso: new Date().toISOString(),
          }),
        setBillingCycle: (cycle) =>
          persist({
            ...state,
            billingCycle: cycle,
            updatedAtIso: new Date().toISOString(),
          }),
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}
