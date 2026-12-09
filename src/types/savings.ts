export interface SavingsContribution {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  tripId?: string;
  targetAmount: number;
  savedAmount: number;
  currency: string;
  targetDate?: string;
  contributions: SavingsContribution[];
  createdAt: string;
  updatedAt: string;
}
