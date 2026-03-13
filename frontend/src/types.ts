export type Member = {
  id: number;
  name: string;
  avatar_color: string;
  email?: string;
};

export type Group = {
  id: number;
  name: string;
  description: string;
  accent: string;
  members: Member[];
  created_at?: string;
};

export type GroupBalanceRead = {
  member_id: number;
  name: string;
  avatar_color: string;
  balance_cents: number;
};

export type SettlementSuggestion = {
  from_id: number;
  from_name: string;
  to_id: number;
  to_name: string;
  amount_cents: number;
};

export type GroupSummary = {
  id: number;
  name: string;
  description: string;
  accent: string;
  total_spend_cents: number;
  balances: GroupBalanceRead[];
  suggestions: SettlementSuggestion[];
};

export type RecentExpense = {
  id: number;
  title: string;
  amount_cents: number;
  group_id: number;
  group_name: string;
  paid_by_name: string;
  participant_names: string[];
  created_at: string;
};

export type Dashboard = {
  total_spend_cents: number;
  open_groups: number;
  total_you_owe_cents: number;
  total_owed_to_you_cents: number;
  recent_expenses: RecentExpense[];
  groups: GroupSummary[];
};

export type ExpensePayload = {
  title: string;
  amount: number;
  group_id: number;
  paid_by_id: number;
  split_type?: 'equal' | 'exact' | 'percentage' | 'shares';
  split_between: number[];
  notes?: string;
};

export type ExpenseParticipantRead = {
  person_id: number;
  share_cents: number;
};

export type Expense = {
  id: number;
  title: string;
  amount_cents: number;
  group_id: number;
  paid_by_id: number;
  split_type: string;
  notes: string;
  created_at: string;
  split_between: ExpenseParticipantRead[];
};

export type Settlement = {
  id: number;
  group_id: number;
  payer_id: number;
  payee_id: number;
  amount_cents: number;
  note: string;
  settled_at: string;
};

export type Notification = {
  id: number;
  person_id: number;
  kind: string;
  message: string;
  read: boolean;
  created_at: string;
};

export type User = {
  id: number;
  name: string;
  email: string;
  avatar_color: string;
  created_at: string;
};

export type AuthState = {
  token: string | null;
  user: User | null;
};
