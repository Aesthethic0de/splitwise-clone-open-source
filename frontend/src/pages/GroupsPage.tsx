import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { createGroup, deleteGroup, fetchGroups } from '../api';
import type { Group } from '../types';
import { accentBg, accentText } from '../utils';

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  async function load() {
    try {
      setGroups(await fetchGroups());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function handleDelete(id: number) {
    if (!confirm('Delete this group and all its expenses?')) return;
    await deleteGroup(id);
    void load();
  }

  if (loading) return <p className="text-sm text-gray-400 p-4">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Groups</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your expense circles</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
        >
          <Plus size={16} /> New Group
        </button>
      </div>

      {groups.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <Users size={40} className="mx-auto mb-3 opacity-30" />
          <p>No groups yet. Create one to get started.</p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map(group => (
          <div key={group.id} className={`rounded-2xl border p-5 ${accentBg(group.accent)} relative group/card`}>
            <button
              onClick={() => handleDelete(group.id)}
              className="absolute top-3 right-3 opacity-0 group-hover/card:opacity-100 transition-opacity text-gray-400 hover:text-red-500"
            >
              <Trash2 size={15} />
            </button>
            <Link to={`/groups/${group.id}`}>
              <p className={`font-semibold ${accentText(group.accent)}`}>{group.name}</p>
              <p className="text-xs text-gray-500 mt-1">{group.description}</p>
              <div className="flex items-center gap-1.5 mt-4">
                {group.members.slice(0, 5).map(m => (
                  <span
                    key={m.id}
                    title={m.name}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold border-2 border-white"
                    style={{ backgroundColor: m.avatar_color }}
                  >
                    {m.name.charAt(0)}
                  </span>
                ))}
                {group.members.length > 5 && (
                  <span className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-xs font-bold border-2 border-white">
                    +{group.members.length - 5}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-2">{group.members.length} member{group.members.length !== 1 ? 's' : ''}</p>
            </Link>
          </div>
        ))}
      </div>

      {showModal && (
        <CreateGroupModal
          onClose={() => setShowModal(false)}
          onCreated={() => { setShowModal(false); void load(); }}
        />
      )}
    </div>
  );
}

function CreateGroupModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState<'lagoon' | 'sunset' | 'forest' | 'violet'>('lagoon');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accents = [
    { value: 'lagoon', label: 'Lagoon', color: 'bg-teal-400' },
    { value: 'sunset', label: 'Sunset', color: 'bg-orange-400' },
    { value: 'forest', label: 'Forest', color: 'bg-green-500' },
    { value: 'violet', label: 'Violet', color: 'bg-violet-500' },
  ] as const;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await createGroup(name, description, accent);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Create Group</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Group Name</label>
            <input
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Goa Trip"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="A short description…"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Color Theme</label>
            <div className="flex gap-2">
              {accents.map(a => (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => setAccent(a.value)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border-2 transition-all ${
                    accent === a.value ? 'border-violet-500 bg-violet-50' : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${a.color}`} />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-sm font-medium rounded-xl hover:bg-gray-50">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-medium rounded-xl">
              {loading ? 'Creating…' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
