import { ExpenseSplit, SplitItemEntry } from '../types/groupExpense';

export interface SplitParticipant {
  id: string;
  name: string;
}

export interface PercentageSplitInput {
  participant: SplitParticipant;
  percentage: number;
}

export interface CustomSplitInput {
  participant: SplitParticipant;
  amount: number;
}

export interface SplitCalculationResult {
  splits: ExpenseSplit[];
  totalAllocated: number;
  remaining: number;
  isValid: boolean;
  error?: string;
}

export interface ItemizedCalculationResult extends SplitCalculationResult {
  subtotal: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  unassignedItems: SplitItemEntry[];
}

/** Round to 2 decimal places safely. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Distributes a target total across weighted shares using the largest-remainder
 * method (in cents/paise) so the resulting amounts always sum exactly to totalAmount.
 */
function allocateByWeights(
  totalAmount: number,
  items: { participant: SplitParticipant; weight: number }[]
): ExpenseSplit[] {
  const totalCents = Math.round(totalAmount * 100);
  const active = items.filter((i) => i.weight > 0);
  if (active.length === 0 || totalCents <= 0) {
    return [];
  }

  const totalWeight = active.reduce((sum, i) => sum + i.weight, 0);
  if (totalWeight <= 0) return [];

  const exactCents = active.map((i) => (totalCents * i.weight) / totalWeight);
  const floored = exactCents.map((c) => Math.floor(c));
  let remainder = totalCents - floored.reduce((s, c) => s + c, 0);

  const remainders = exactCents
    .map((c, idx) => ({ idx, frac: c - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainders.length && remainder > 0; i++) {
    floored[remainders[i].idx] += 1;
    remainder -= 1;
  }

  return active
    .map((item, idx) => ({
      memberId: item.participant.id,
      memberName: item.participant.name,
      amount: floored[idx] / 100,
    }))
    .filter((s) => s.amount > 0);
}

/**
 * Equal split across selected participants with exact cent remainder distribution.
 */
export function calculateEqualSplit(
  totalAmount: number,
  participants: SplitParticipant[]
): SplitCalculationResult {
  const cleanTotal = round2(totalAmount);
  if (cleanTotal <= 0) {
    return {
      splits: [],
      totalAllocated: 0,
      remaining: cleanTotal,
      isValid: false,
      error: 'Enter a valid total amount greater than 0.',
    };
  }
  if (participants.length === 0) {
    return {
      splits: [],
      totalAllocated: 0,
      remaining: cleanTotal,
      isValid: false,
      error: 'Select at least one participant.',
    };
  }

  const splits = allocateByWeights(
    cleanTotal,
    participants.map((p) => ({ participant: p, weight: 1 }))
  );
  const totalAllocated = round2(splits.reduce((s, x) => s + x.amount, 0));

  return {
    splits,
    totalAllocated,
    remaining: round2(cleanTotal - totalAllocated),
    isValid: true,
  };
}

/**
 * Percentage-based split where percentages must total 100%.
 */
export function calculatePercentageSplit(
  totalAmount: number,
  entries: PercentageSplitInput[]
): SplitCalculationResult {
  const cleanTotal = round2(totalAmount);
  if (cleanTotal <= 0) {
    return {
      splits: [],
      totalAllocated: 0,
      remaining: cleanTotal,
      isValid: false,
      error: 'Enter a valid total amount greater than 0.',
    };
  }

  const totalPct = round2(entries.reduce((s, e) => s + (Number(e.percentage) || 0), 0));
  const pctDiff = round2(100 - totalPct);

  if (Math.abs(pctDiff) > 0.05) {
    return {
      splits: allocateByWeights(
        round2((cleanTotal * Math.min(totalPct, 100)) / 100),
        entries.map((e) => ({
          participant: e.participant,
          weight: Math.max(0, Number(e.percentage) || 0),
        }))
      ),
      totalAllocated: round2((cleanTotal * totalPct) / 100),
      remaining: round2(cleanTotal - (cleanTotal * totalPct) / 100),
      isValid: false,
      error:
        pctDiff > 0
          ? `${pctDiff}% remaining to reach 100%.`
          : `Total exceeds 100% by ${Math.abs(pctDiff)}%.`,
    };
  }

  const splits = allocateByWeights(
    cleanTotal,
    entries.map((e) => ({
      participant: e.participant,
      weight: Math.max(0, Number(e.percentage) || 0),
    }))
  );
  const totalAllocated = round2(splits.reduce((s, x) => s + x.amount, 0));

  return {
    splits,
    totalAllocated,
    remaining: round2(cleanTotal - totalAllocated),
    isValid: splits.length > 0,
    error: splits.length === 0 ? 'Assign percentage to at least one member.' : undefined,
  };
}

/**
 * Custom exact-amount split where entered amounts must sum to totalAmount.
 */
export function calculateCustomSplit(
  totalAmount: number,
  entries: CustomSplitInput[]
): SplitCalculationResult {
  const cleanTotal = round2(totalAmount);
  if (cleanTotal <= 0) {
    return {
      splits: [],
      totalAllocated: 0,
      remaining: cleanTotal,
      isValid: false,
      error: 'Enter a valid total amount greater than 0.',
    };
  }

  const splits: ExpenseSplit[] = entries
    .map((e) => ({
      memberId: e.participant.id,
      memberName: e.participant.name,
      amount: round2(Math.max(0, Number(e.amount) || 0)),
    }))
    .filter((s) => s.amount > 0);

  const totalAllocated = round2(splits.reduce((s, x) => s + x.amount, 0));
  const remaining = round2(cleanTotal - totalAllocated);
  const isValid = Math.abs(remaining) <= 0.05 && splits.length > 0;

  return {
    splits,
    totalAllocated,
    remaining,
    isValid,
    error: !isValid
      ? remaining > 0
        ? `Remaining ${remaining.toFixed(2)} to allocate.`
        : `Allocated exceeds total by ${Math.abs(remaining).toFixed(2)}.`
      : undefined,
  };
}

/**
 * Item-based split: each item is split equally among its assigned participants,
 * and optional tax & tip are allocated proportionally to each participant's item subtotal.
 */
export function calculateItemizedSplit(
  items: SplitItemEntry[],
  participants: SplitParticipant[],
  taxAmount = 0,
  tipAmount = 0
): ItemizedCalculationResult {
  const cleanTax = round2(Math.max(0, taxAmount));
  const cleanTip = round2(Math.max(0, tipAmount));
  const validItems = items.filter((it) => it.amount > 0);
  const unassignedItems = validItems.filter((it) => it.assignedMemberIds.length === 0);

  const subtotal = round2(validItems.reduce((s, it) => s + it.amount, 0));
  const grandTotal = round2(subtotal + cleanTax + cleanTip);

  if (validItems.length === 0) {
    return {
      splits: [],
      subtotal: 0,
      taxAmount: cleanTax,
      tipAmount: cleanTip,
      grandTotal,
      totalAllocated: 0,
      remaining: grandTotal,
      unassignedItems: [],
      isValid: false,
      error: 'Add at least one item with an amount greater than 0.',
    };
  }

  if (unassignedItems.length > 0) {
    return {
      splits: [],
      subtotal,
      taxAmount: cleanTax,
      tipAmount: cleanTip,
      grandTotal,
      totalAllocated: 0,
      remaining: grandTotal,
      unassignedItems,
      isValid: false,
      error: `${unassignedItems.length} item(s) not assigned to any participant.`,
    };
  }

  const participantMap = new Map<string, SplitParticipant>();
  participants.forEach((p) => participantMap.set(p.id, p));

  const perMemberCents = new Map<string, number>();
  participants.forEach((p) => perMemberCents.set(p.id, 0));

  for (const item of validItems) {
    const assigned = item.assignedMemberIds
      .map((id) => participantMap.get(id))
      .filter((p): p is SplitParticipant => Boolean(p));

    if (assigned.length === 0) continue;
    const itemSplits = allocateByWeights(
      round2(item.amount),
      assigned.map((p) => ({ participant: p, weight: 1 }))
    );
    for (const sp of itemSplits) {
      perMemberCents.set(
        sp.memberId,
        (perMemberCents.get(sp.memberId) ?? 0) + Math.round(sp.amount * 100)
      );
    }
  }

  // Allocate tax + tip proportionally to each member's item subtotal
  const extras = round2(cleanTax + cleanTip);
  if (extras > 0) {
    const extraSplits = allocateByWeights(
      extras,
      participants.map((p) => ({
        participant: p,
        weight: perMemberCents.get(p.id) ?? 0,
      }))
    );
    for (const sp of extraSplits) {
      perMemberCents.set(
        sp.memberId,
        (perMemberCents.get(sp.memberId) ?? 0) + Math.round(sp.amount * 100)
      );
    }
  }

  const splits: ExpenseSplit[] = participants
    .map((p) => ({
      memberId: p.id,
      memberName: p.name,
      amount: (perMemberCents.get(p.id) ?? 0) / 100,
    }))
    .filter((s) => s.amount > 0);

  const totalAllocated = round2(splits.reduce((s, x) => s + x.amount, 0));

  return {
    splits,
    subtotal,
    taxAmount: cleanTax,
    tipAmount: cleanTip,
    grandTotal,
    totalAllocated,
    remaining: round2(grandTotal - totalAllocated),
    unassignedItems: [],
    isValid: splits.length > 0,
  };
}
