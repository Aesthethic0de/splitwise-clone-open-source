import { useEffect, useState } from 'react';
import { Bell, BellOff, Check } from 'lucide-react';
import { fetchGroups, fetchNotifications, markNotificationsRead } from '../api';
import type { Group, Notification } from '../types';
import { formatDate } from '../utils';

const KIND_COLORS: Record<string, string> = {
  expense_added: 'bg-violet-100 text-violet-600',
  settlement_completed: 'bg-green-100 text-green-600',
  added_to_group: 'bg-teal-100 text-teal-600',
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [personId, setPersonId] = useState<number | null>(null);

  useEffect(() => {
    // Load groups to pick a person — we use the first person from the first group
    fetchGroups().then(groups => {
      const firstPersonId = groups[0]?.members[0]?.id ?? null;
      setPersonId(firstPersonId);
      if (firstPersonId) {
        return fetchNotifications(firstPersonId);
      }
      return [];
    }).then(setNotifications).finally(() => setLoading(false));
  }, []);

  async function handleMarkRead() {
    if (!personId) return;
    await markNotificationsRead(personId);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }

  const unread = notifications.filter(n => !n.read).length;

  if (loading) return <p className="text-sm text-gray-400 p-4">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-500 text-sm mt-1">
            {unread > 0 ? `${unread} unread notification${unread !== 1 ? 's' : ''}` : 'All caught up'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={handleMarkRead}
            className="flex items-center gap-1.5 text-sm text-violet-600 hover:underline"
          >
            <Check size={15} /> Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <BellOff size={40} className="mx-auto mb-3 opacity-30" />
          <p>No notifications yet.</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
        {notifications.map(n => (
          <div key={n.id} className={`flex items-start gap-3 p-4 ${!n.read ? 'bg-violet-50/30' : ''}`}>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-sm ${KIND_COLORS[n.kind] ?? 'bg-gray-100 text-gray-500'}`}>
              <Bell size={14} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm ${!n.read ? 'font-medium text-gray-900' : 'text-gray-700'}`}>
                {n.message}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{formatDate(n.created_at)}</p>
            </div>
            {!n.read && (
              <span className="w-2 h-2 rounded-full bg-violet-500 flex-shrink-0 mt-2" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
