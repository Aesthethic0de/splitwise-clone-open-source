import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronsRight } from 'lucide-react';
import { fetchDashboard } from '../api';
import type { Dashboard } from '../types';
import { accentBg, accentText, formatCurrency } from '../utils';

export default function SettlementsPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-gray-400 p-4">Loading…</p>;

  const allSuggestions = (data?.groups ?? []).flatMap(g =>
    g.suggestions.map(s => ({ ...s, group_id: g.id, group_name: g.name, accent: g.accent }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settlements</h1>
        <p className="text-gray-500 text-sm mt-1">
          Simplified debt suggestions across all groups
        </p>
      </div>

      {allSuggestions.length === 0 && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center">
          <p className="text-green-700 font-medium">All settled up! 🎉</p>
          <p className="text-green-600 text-sm mt-1">No outstanding balances across any group.</p>
        </div>
      )}

      {(data?.groups ?? []).filter(g => g.suggestions.length > 0).map(group => (
        <div key={group.id} className={`rounded-2xl border p-5 ${accentBg(group.accent)}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className={`font-semibold ${accentText(group.accent)}`}>{group.name}</p>
              <p className="text-xs text-gray-500">{group.suggestions.length} transaction{group.suggestions.length !== 1 ? 's' : ''} to settle</p>
            </div>
            <Link
              to={`/groups/${group.id}`}
              className="flex items-center gap-1 text-xs text-violet-600 hover:underline"
            >
              Manage <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-2">
            {group.suggestions.map((s, i) => (
              <div key={i} className="flex items-center gap-2 bg-white/70 rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-2 flex-1">
                  <span className="text-sm font-medium text-gray-800">{s.from_name}</span>
                  <ChevronsRight size={14} className="text-gray-400" />
                  <span className="text-sm font-medium text-gray-800">{s.to_name}</span>
                </div>
                <span className="text-sm font-bold text-orange-600">
                  {formatCurrency(s.amount_cents)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
        <p className="text-xs text-gray-500">
          To record a payment, go to the group page and use the <strong>Settlements</strong> tab.
          The suggestions above use a debt-minimization algorithm to reduce the number of transactions.
        </p>
      </div>
    </div>
  );
}
