import { getData, saveData, STORAGE_KEYS } from './storage';
import { SavingsContribution, SavingsGoal } from '../types/savings';

export async function getSavingsGoals(): Promise<SavingsGoal[]> {
  return getData<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, []);
}

export async function addSavingsGoal(goal: SavingsGoal): Promise<void> {
  const all = await getSavingsGoals();
  await saveData(STORAGE_KEYS.SAVINGS_GOALS, [goal, ...all]);
}

export async function updateSavingsGoal(updated: SavingsGoal): Promise<void> {
  const all = await getSavingsGoals();
  const next = all.map((g) => (g.id === updated.id ? updated : g));
  await saveData(STORAGE_KEYS.SAVINGS_GOALS, next);
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  const all = await getSavingsGoals();
  await saveData(
    STORAGE_KEYS.SAVINGS_GOALS,
    all.filter((g) => g.id !== id)
  );
}

export async function addSavingsContribution(
  goalId: string,
  contribution: SavingsContribution
): Promise<void> {
  const all = await getSavingsGoals();
  const next = all.map((g) => {
    if (g.id !== goalId) return g;
    const nextSaved = Math.max(0, Math.round((g.savedAmount + contribution.amount) * 100) / 100);
    return {
      ...g,
      savedAmount: nextSaved,
      contributions: [contribution, ...(g.contributions || [])],
      updatedAt: new Date().toISOString(),
    };
  });
  await saveData(STORAGE_KEYS.SAVINGS_GOALS, next);
}
