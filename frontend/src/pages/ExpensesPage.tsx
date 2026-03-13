import { FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { createExpense, deleteExpense, fetchDashboard, fetchGroups } from '../api';
import type { Dashboard, Group, RecentExpense } from '../types';
import { formatCurrency, formatDate } from '../utils';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<RecentExpense[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    const [dash, grps] = await Promise.all([fetchDashboard(), fetchGroups()]);
    setExpenses(dash.recent_expenses);
    setGroups(grps);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function handleDelete(id: number) {
    if (!confirm('Delete this expense?')) return;
    await deleteExpense(id);
    void load();
  }

  if (loading) return <p className="text-sm text-gray-400 p-4">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="text-gray-500 text-sm mt-1">All recent expenses across groups</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
        >
          <Plus size={16} /> Add Expense
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
        {expenses.length === 0 && (
          <p className="text-sm text-gray-400 p-6 text-center">No expenses yet.</p>
        )}
        {expenses.map(exp => (
          <div key={exp.id} className="flex items-start gap-3 p-4 group/row hover:bg-gray-50 transition-colors">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900 truncate">{exp.title}</p>
                <span className="text-sm font-semibold text-gray-800 ml-2 flex-shrink-0">
                  {formatCurrency(exp.amount_cents)}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                {exp.paid_by_name} · {exp.group_name} · splits to {exp.participant_names.join(', ')}
              </p>
              <p className="text-xs text-gray-300 mt-0.5">{formatDate(exp.created_at)}</p>
            </div>
            <button
              onClick={() => handleDelete(exp.id)}
              className="opacity-0 group-hover/row:opacity-100 transition-opacity text-gray-300 hover:text-red-500 flex-shrink-0 mt-0.5"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {showModal && (
        <QuickAddExpenseModal
          groups={groups}
          onClose={() => setShowModal(false)}
          onCreated={() => { setShowModal(false); void load(); }}
        />
      )}
    </div>
  );
}

function QuickAddExpenseModal({
  groups,
  onClose,
  onCreated,
}: {
  groups: Group[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [groupId, setGroupId] = useState<number>(groups[0]?.id ?? 0);
  const [paidById, setPaidById] = useState<number>(groups[0]?.members[0]?.id ?? 0);
  const [splitType, setSplitType] = useState<'equal' | 'exact' | 'percentage' | 'shares'>('equal');
  const [splitBetween, setSplitBetween] = useState<number[]>(groups[0]?.members.map(m => m.id) ?? []);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeGroup = groups.find(g => g.id === groupId);

  function handleGroupChange(id: number) {
    const g = groups.find(g => g.id === id);
    setGroupId(id);
    setPaidById(g?.members[0]?.id ?? 0);
    setSplitBetween(g?.members.map(m => m.id) ?? []);
  }

  function toggle(id: number) {
    setSplitBetween(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (splitBetween.length === 0) { setError('Select at least one participant'); return; }
    setLoading(true);
    setError(null);
    try {
      await createExpense({ title, amount: Number(amount), group_id: groupId, paid_by_id: paidById, split_type: splitType, split_between: splitBetween, notes });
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
            <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Dinner, taxi, groceries…"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
              <input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Group</label>
              <select value={groupId} onChange={e => handleGroupChange(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Paid by</label>
              <select value={paidById} onChange={e => setPaidById(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                {(activeGroup?.members ?? []).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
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
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Split between</label>
              <button type="button" onClick={() => setSplitBetween(activeGroup?.members.map(m => m.id) ?? [])}
                className="text-xs text-violet-600 hover:underline">All</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(activeGroup?.members ?? []).map(m => (
                <button key={m.id} type="button" onClick={() => toggle(m.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    splitBetween.includes(m.id) ? 'bg-violet-50 border-violet-300 text-violet-700' : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}>
                  <span className="w-4 h-4 rounded-full" style={{ backgroundColor: m.avatar_color }} />
                  {m.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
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
