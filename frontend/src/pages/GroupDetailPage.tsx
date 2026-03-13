import { FormEvent, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  UserMinus,
  UserPlus,
  X,
  ChevronsRight,
} from 'lucide-react';
import {
  addGroupMember,
  createExpense,
  createSettlement,
  deleteExpense,
  fetchGroupBalances,
  fetchGroupExpenses,
  fetchGroups,
  fetchPeople,
  fetchSettlements,
  removeGroupMember,
} from '../api';
import type { Expense, Group, GroupSummary, Member, Settlement } from '../types';
import { accentBg, accentText, formatCurrency, formatDate, formatSignedCurrency } from '../utils';

type Tab = 'expenses' | 'balances' | 'members' | 'settlements';

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const groupId = Number(id);

  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [balances, setBalances] = useState<GroupSummary | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [allPeople, setAllPeople] = useState<Member[]>([]);
  const [tab, setTab] = useState<Tab>('expenses');
  const [loading, setLoading] = useState(true);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showSettle, setShowSettle] = useState(false);

  async function load() {
    try {
      const [groups, exps, bal, settles, people] = await Promise.all([
        fetchGroups(),
        fetchGroupExpenses(groupId),
        fetchGroupBalances(groupId),
        fetchSettlements(groupId),
        fetchPeople(),
      ]);
      setGroup(groups.find(g => g.id === groupId) ?? null);
      setExpenses(exps);
      setBalances(bal);
      setSettlements(settles);
      setAllPeople(people);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [groupId]);

  async function handleDeleteExpense(expenseId: number) {
    if (!confirm('Delete this expense?')) return;
    await deleteExpense(expenseId);
    void load();
  }

  async function handleRemoveMember(personId: number) {
    if (!confirm('Remove this member?')) return;
    await removeGroupMember(groupId, personId);
    void load();
  }

  if (loading) return <p className="text-sm text-gray-400 p-4">Loading…</p>;
  if (!group) return <p className="text-sm text-red-500 p-4">Group not found.</p>;

  const TABS: { key: Tab; label: string }[] = [
    { key: 'expenses', label: 'Expenses' },
    { key: 'balances', label: 'Balances' },
    { key: 'members', label: 'Members' },
    { key: 'settlements', label: 'Settlements' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to="/groups" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900">{group.name}</h1>
          <p className="text-gray-500 text-sm">{group.description}</p>
        </div>
        <button
          onClick={() => setShowAddExpense(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium px-3 py-2 rounded-xl transition-colors"
        >
          <Plus size={15} /> Add Expense
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-all ${
              tab === t.key ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Expenses tab */}
      {tab === 'expenses' && (
        <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
          {expenses.length === 0 && (
            <p className="text-sm text-gray-400 p-6 text-center">No expenses yet.</p>
          )}
          {expenses.map(exp => {
            const payer = group.members.find(m => m.id === exp.paid_by_id);
            return (
              <div key={exp.id} className="flex items-start gap-3 p-4 group/row">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900 truncate">{exp.title}</p>
                    <span className="text-sm font-semibold text-gray-800 ml-2">
                      {formatCurrency(exp.amount_cents)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {payer?.name ?? '?'} paid · {exp.split_type} split · {formatDate(exp.created_at)}
                  </p>
                  {exp.notes && <p className="text-xs text-gray-400 italic mt-0.5">{exp.notes}</p>}
                </div>
                <button
                  onClick={() => handleDeleteExpense(exp.id)}
                  className="opacity-0 group-hover/row:opacity-100 transition-opacity text-gray-300 hover:text-red-500 flex-shrink-0 mt-0.5"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Balances tab */}
      {tab === 'balances' && balances && (
        <div className="space-y-4">
          <div className={`rounded-2xl border p-5 ${accentBg(group.accent)}`}>
            <p className="text-xs font-medium text-gray-500 mb-3">Member Balances</p>
            <div className="space-y-2">
              {balances.balances.map(b => (
                <div key={b.member_id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{ backgroundColor: b.avatar_color }}
                    >
                      {b.name.charAt(0)}
                    </span>
                    <span className="text-sm text-gray-800">{b.name}</span>
                  </div>
                  <span className={`text-sm font-semibold ${b.balance_cents >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                    {formatSignedCurrency(b.balance_cents)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {balances.suggestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-900">Settlement Suggestions</p>
                <button
                  onClick={() => setShowSettle(true)}
                  className="text-xs text-violet-600 hover:underline"
                >
                  Record settlement
                </button>
              </div>
              <div className="space-y-2">
                {balances.suggestions.map((s, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-gray-800">{s.from_name}</span>
                    <ChevronsRight size={14} className="text-gray-400" />
                    <span className="font-medium text-gray-800">{s.to_name}</span>
                    <span className="ml-auto text-orange-600 font-semibold">{formatCurrency(s.amount_cents)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Members tab */}
      {tab === 'members' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-900">Members ({group.members.length})</p>
            <button
              onClick={() => setShowAddMember(true)}
              className="flex items-center gap-1.5 text-xs text-violet-600 hover:underline"
            >
              <UserPlus size={13} /> Add member
            </button>
          </div>
          <div className="space-y-2">
            {group.members.map(m => (
              <div key={m.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                    style={{ backgroundColor: m.avatar_color }}
                  >
                    {m.name.charAt(0)}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{m.name}</p>
                    {m.email && <p className="text-xs text-gray-400">{m.email}</p>}
                  </div>
                </div>
                <button
                  onClick={() => handleRemoveMember(m.id)}
                  className="text-gray-300 hover:text-red-500 transition-colors"
                  title="Remove member"
                >
                  <UserMinus size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Settlements tab */}
      {tab === 'settlements' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-900">Payment History</p>
            <button
              onClick={() => setShowSettle(true)}
              className="flex items-center gap-1.5 text-xs text-violet-600 hover:underline"
            >
              <Plus size={13} /> Record payment
            </button>
          </div>
          {settlements.length === 0 && (
            <p className="text-sm text-gray-400 p-4 text-center bg-white rounded-2xl border border-gray-100">
              No settlements recorded yet.
            </p>
          )}
          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
            {settlements.map(s => {
              const payer = group.members.find(m => m.id === s.payer_id);
              const payee = group.members.find(m => m.id === s.payee_id);
              return (
                <div key={s.id} className="flex items-center gap-3 p-4">
                  <div className="flex-1">
                    <p className="text-sm text-gray-800">
                      <span className="font-medium">{payer?.name ?? '?'}</span>
                      {' paid '}
                      <span className="font-medium">{payee?.name ?? '?'}</span>
                    </p>
                    {s.note && <p className="text-xs text-gray-400 italic">{s.note}</p>}
                    <p className="text-xs text-gray-400">{formatDate(s.settled_at)}</p>
                  </div>
                  <span className="text-sm font-semibold text-green-600">{formatCurrency(s.amount_cents)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals */}
      {showAddExpense && (
        <AddExpenseModal
          group={group}
          onClose={() => setShowAddExpense(false)}
          onCreated={() => { setShowAddExpense(false); void load(); }}
        />
      )}
      {showAddMember && (
        <AddMemberModal
          groupId={groupId}
          currentMemberIds={group.members.map(m => m.id)}
          allPeople={allPeople}
          onClose={() => setShowAddMember(false)}
          onAdded={() => { setShowAddMember(false); void load(); }}
        />
      )}
      {showSettle && (
        <SettleModal
          group={group}
          suggestions={balances?.suggestions ?? []}
          onClose={() => setShowSettle(false)}
          onSettled={() => { setShowSettle(false); void load(); }}
        />
      )}
    </div>
  );
}

// ── Add Expense Modal ─────────────────────────────────────────────────────────

function AddExpenseModal({
  group,
  onClose,
  onCreated,
}: {
  group: Group;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidById, setPaidById] = useState<number>(group.members[0]?.id ?? 0);
  const [splitType, setSplitType] = useState<'equal' | 'exact' | 'percentage' | 'shares'>('equal');
  const [splitBetween, setSplitBetween] = useState<number[]>(group.members.map(m => m.id));
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(id: number) {
    setSplitBetween(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (splitBetween.length === 0) { setError('Select at least one participant'); return; }
    setLoading(true);
    setError(null);
    try {
      await createExpense({
        title,
        amount: Number(amount),
        group_id: group.id,
        paid_by_id: paidById,
        split_type: splitType,
        split_between: splitBetween,
        notes,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <h2 className="font-semibold text-gray-900">Add Expense</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Dinner at restaurant"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
              <input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Split Type</label>
              <select value={splitType} onChange={e => setSplitType(e.target.value as typeof splitType)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                <option value="equal">Equal</option>
                <option value="exact">Exact</option>
                <option value="percentage">Percentage</option>
                <option value="shares">Shares</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Paid by</label>
            <select value={paidById} onChange={e => setPaidById(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
              {group.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Split between</label>
              <button type="button" onClick={() => setSplitBetween(group.members.map(m => m.id))}
                className="text-xs text-violet-600 hover:underline">All</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {group.members.map(m => (
                <button key={m.id} type="button" onClick={() => toggle(m.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    splitBetween.includes(m.id)
                      ? 'bg-violet-50 border-violet-300 text-violet-700'
                      : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}>
                  <span className="w-4 h-4 rounded-full inline-block" style={{ backgroundColor: m.avatar_color }} />
                  {m.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any context…"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none" />
          </div>
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-sm font-medium rounded-xl hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-medium rounded-xl">
              {loading ? 'Saving…' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Add Member Modal ──────────────────────────────────────────────────────────

function AddMemberModal({
  groupId,
  currentMemberIds,
  allPeople,
  onClose,
  onAdded,
}: {
  groupId: number;
  currentMemberIds: number[];
  allPeople: Member[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const available = allPeople.filter(p => !currentMemberIds.includes(p.id));
  const [personId, setPersonId] = useState<number>(available[0]?.id ?? 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    if (!personId) return;
    setLoading(true);
    setError(null);
    try {
      await addGroupMember(groupId, personId);
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Add Member</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          {available.length === 0 ? (
            <p className="text-sm text-gray-500">All available people are already in this group.</p>
          ) : (
            <select value={personId} onChange={e => setPersonId(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
              {available.map(p => <option key={p.id} value={p.id}>{p.name} {p.email ? `(${p.email})` : ''}</option>)}
            </select>
          )}
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-sm font-medium rounded-xl hover:bg-gray-50">Cancel</button>
            <button disabled={loading || available.length === 0} onClick={handleAdd}
              className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-medium rounded-xl">
              {loading ? 'Adding…' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Settle Modal ──────────────────────────────────────────────────────────────

function SettleModal({
  group,
  suggestions,
  onClose,
  onSettled,
}: {
  group: Group;
  suggestions: { from_id: number; from_name: string; to_id: number; to_name: string; amount_cents: number }[];
  onClose: () => void;
  onSettled: () => void;
}) {
  const [payerId, setPayerId] = useState<number>(
    suggestions[0]?.from_id ?? group.members[0]?.id ?? 0
  );
  const [payeeId, setPayeeId] = useState<number>(
    suggestions[0]?.to_id ?? group.members[1]?.id ?? 0
  );
  const [amount, setAmount] = useState(
    suggestions[0] ? String(suggestions[0].amount_cents / 100) : ''
  );
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applySuggestion(s: typeof suggestions[0]) {
    setPayerId(s.from_id);
    setPayeeId(s.to_id);
    setAmount(String(s.amount_cents / 100));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await createSettlement(group.id, payerId, payeeId, Number(amount), note);
      onSettled();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Record Settlement</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {suggestions.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Suggestions</p>
              <div className="space-y-1.5">
                {suggestions.map((s, i) => (
                  <button key={i} type="button" onClick={() => applySuggestion(s)}
                    className="w-full flex items-center justify-between px-3 py-2 bg-orange-50 border border-orange-200 rounded-xl text-xs hover:bg-orange-100 transition-colors">
                    <span>{s.from_name} → {s.to_name}</span>
                    <span className="font-semibold text-orange-600">{formatCurrency(s.amount_cents)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Paid by</label>
              <select value={payerId} onChange={e => setPayerId(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                {group.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Paid to</label>
              <select value={payeeId} onChange={e => setPayeeId(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                {group.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
            <input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Note (optional)</label>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Cash payment"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-sm font-medium rounded-xl hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-medium rounded-xl">
              {loading ? 'Saving…' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
