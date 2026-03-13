import type {
  Dashboard,
  Expense,
  ExpensePayload,
  Group,
  GroupSummary,
  Member,
  Notification,
  Settlement,
  User,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000';


function getToken(): string | null {
  return localStorage.getItem('splitwise_token');
}


async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(errorBody.detail ?? 'Request failed');
  }

  // DELETE/204 endpoints return no body; avoid JSON parse failures.
  if (response.status === 204) {
    return undefined as T;
  }

  const raw = await response.text();
  if (!raw) {
    return undefined as T;
  }

  return JSON.parse(raw) as T;
}


// ── Auth ──────────────────────────────────────────────────────────────────────

export function signup(name: string, email: string, password: string, avatarColor?: string) {
  return request<User>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, avatar_color: avatarColor }),
  });
}

export async function login(email: string, password: string): Promise<string> {
  const data = await request<{ access_token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return data.access_token;
}

export function fetchMe() {
  return request<User>('/auth/me');
}


// ── People ────────────────────────────────────────────────────────────────────

export function fetchPeople() {
  return request<Member[]>('/api/people');
}


// ── Groups ────────────────────────────────────────────────────────────────────

export function fetchDashboard() {
  return request<Dashboard>('/api/dashboard');
}


export function fetchGroups() {
  return request<Group[]>('/api/groups');
}


export function createGroup(name: string, description: string, accent: string) {
  return request<Group>('/api/groups', {
    method: 'POST',
    body: JSON.stringify({ name, description, accent }),
  });
}


export function addGroupMember(groupId: number, personId: number) {
  return request<Group>(`/api/groups/${groupId}/members`, {
    method: 'POST',
    body: JSON.stringify({ person_id: personId }),
  });
}


export function removeGroupMember(groupId: number, personId: number) {
  return request<Group>(`/api/groups/${groupId}/members/${personId}`, {
    method: 'DELETE',
  });
}


export function deleteGroup(groupId: number) {
  return request<void>(`/api/groups/${groupId}`, { method: 'DELETE' });
}


// ── Expenses ──────────────────────────────────────────────────────────────────

export function fetchGroupExpenses(groupId: number) {
  return request<Expense[]>(`/api/groups/${groupId}/expenses`);
}


export function createExpense(payload: ExpensePayload) {
  return request('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}


export function updateExpense(expenseId: number, payload: Partial<ExpensePayload>) {
  return request<Expense>(`/api/expenses/${expenseId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}


export function deleteExpense(expenseId: number) {
  return request<void>(`/api/expenses/${expenseId}`, { method: 'DELETE' });
}


// ── Balances ──────────────────────────────────────────────────────────────────

export function fetchGroupBalances(groupId: number) {
  return request<GroupSummary>(`/api/groups/${groupId}/balances`);
}


// ── Settlements ───────────────────────────────────────────────────────────────

export function fetchSettlements(groupId: number) {
  return request<Settlement[]>(`/api/groups/${groupId}/settlements`);
}


export function createSettlement(groupId: number, payerId: number, payeeId: number, amount: number, note?: string) {
  return request<Settlement>('/api/settle', {
    method: 'POST',
    body: JSON.stringify({ group_id: groupId, payer_id: payerId, payee_id: payeeId, amount, note: note ?? '' }),
  });
}


// ── Notifications ─────────────────────────────────────────────────────────────

export function fetchNotifications(personId: number) {
  return request<Notification[]>(`/api/notifications/${personId}`);
}


export function markNotificationsRead(personId: number) {
  return request<void>(`/api/notifications/${personId}/read`, { method: 'POST' });
}
