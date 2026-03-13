import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeIndianRupee, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { fetchDashboard } from '../api';
import type { Dashboard } from '../types';
import { formatCurrency, formatDate, formatSignedCurrency, accentBg, accentText } from '../utils';

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
        Loading dashboard…
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Your expense overview at a glance</p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<BadgeIndianRupee size={20} className="text-violet-600" />}
          bg="bg-violet-50"
          label="Total tracked"
          value={formatCurrency(data?.total_spend_cents ?? 0)}
        />
        <MetricCard
          icon={<Users size={20} className="text-teal-600" />}
          bg="bg-teal-50"
          label="Active groups"
          value={String(data?.open_groups ?? 0)}
        />
        <MetricCard
          icon={<TrendingDown size={20} className="text-red-500" />}
          bg="bg-red-50"
          label="You owe"
          value={formatCurrency(data?.total_you_owe_cents ?? 0)}
          valueClass="text-red-600"
        />
        <MetricCard
          icon={<TrendingUp size={20} className="text-green-600" />}
          bg="bg-green-50"
          label="Owed to you"
          value={formatCurrency(data?.total_owed_to_you_cents ?? 0)}
          valueClass="text-green-600"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Group balance cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Group Balances</h2>
            <Link to="/groups" className="text-sm text-violet-600 hover:underline flex items-center gap-1">
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {(data?.groups ?? []).map(group => (
            <Link
              key={group.id}
              to={`/groups/${group.id}`}
              className={`block rounded-2xl border p-4 hover:shadow-md transition-shadow ${accentBg(group.accent)}`}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className={`font-semibold text-sm ${accentText(group.accent)}`}>{group.name}</p>
                  <p className="text-xs text-gray-500">{group.description}</p>
                </div>
                <span className="text-sm font-bold text-gray-800">
                  {formatCurrency(group.total_spend_cents)}
                </span>
              </div>
              <div className="space-y-1.5">
                {group.balances.slice(0, 3).map(b => (
                  <div key={b.member_id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                        style={{ backgroundColor: b.avatar_color }}
                      >
                        {b.name.charAt(0)}
                      </span>
                      <span className="text-xs text-gray-700">{b.name}</span>
                    </div>
                    <span className={`text-xs font-semibold ${b.balance_cents >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {formatSignedCurrency(b.balance_cents)}
                    </span>
                  </div>
                ))}
              </div>
            </Link>
          ))}
        </div>

        {/* Recent expenses */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Recent Expenses</h2>
            <Link to="/expenses" className="text-sm text-violet-600 hover:underline flex items-center gap-1">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
            {(data?.recent_expenses ?? []).length === 0 && (
              <p className="text-sm text-gray-400 p-4 text-center">No expenses yet</p>
            )}
            {(data?.recent_expenses ?? []).map(expense => (
              <div key={expense.id} className="flex items-start gap-3 p-4">
                <div className="w-8 h-8 bg-gray-100 rounded-xl flex items-center justify-center text-gray-500 flex-shrink-0">
                  <BadgeIndianRupee size={14} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900 truncate">{expense.title}</p>
                    <span className="text-sm font-semibold text-gray-800 ml-2 flex-shrink-0">
                      {formatCurrency(expense.amount_cents)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {expense.paid_by_name} · {expense.group_name} · {formatDate(expense.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon,
  bg,
  label,
  value,
  valueClass = 'text-gray-900',
}: {
  icon: React.ReactNode;
  bg: string;
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4">
      <div className={`inline-flex p-2 rounded-xl ${bg} mb-3`}>{icon}</div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${valueClass}`}>{value}</p>
    </div>
  );
}
