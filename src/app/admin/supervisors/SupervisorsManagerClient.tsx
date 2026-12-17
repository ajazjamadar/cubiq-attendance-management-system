'use client';

import React, { useState } from 'react';
import { SIGN_IN_PATH } from '@/lib/roles';
import { User, SiteLocation, UserStatus } from '@/types';
import {
  createSupervisorAction,
  toggleUserStatusAction,
  deleteSupervisorAction,
} from '@/app/actions/supervisors';
import {
  UserCheck,
  Plus,
  Copy,
  Check,
  RefreshCw,
  X,
  AlertCircle,
  MapPin,
  Loader2,
  KeyRound,
  Search,
  Download,
  Trash2,
} from 'lucide-react';

type Supervisor = Pick<User, 'user_id' | 'name' | 'username' | 'role' | 'status'>;

interface Props {
  initialSupervisors: Supervisor[];
  locations: SiteLocation[];
}

export default function SupervisorsManagerClient({ initialSupervisors, locations }: Props) {
  const [supervisors, setSupervisors] = useState<Supervisor[]>(initialSupervisors);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form inputs
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [locationId, setLocationId] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Newly created credentials pop-up
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    username: string;
    plainPassword: string;
    locationName?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Helper generators
  const handleAutoGenerate = () => {
    if (!name) {
      setError('Please type supervisor name first.');
      return;
    }
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40) || 'sup';
    const rand = Math.floor(100 + Math.random() * 900);
    setUsername(`${clean}${rand}`);

    const bytes = crypto.getRandomValues(new Uint8Array(12));
    setPassword(Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join(''));
    setError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('username', username);
    formData.append('password', password);
    formData.append('location_id', locationId);

    const res = await createSupervisorAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to create supervisor');
      setLoading(false);
    } else {
      const assignedLoc = locations.find((l) => l.location_id === locationId);
      const newUser: Supervisor = {
        user_id: res.user!.user_id,
        name: res.user!.name,
        role: 'SUPERVISOR',
        username: res.user!.username,
        status: 'ACTIVE',
      };

      setSupervisors([newUser, ...supervisors]);
      setCreatedCredentials({
        name: res.user!.name,
        username: res.user!.username,
        plainPassword: res.user!.plainPassword,
        locationName: assignedLoc?.location_name,
      });

      // Reset form
      setName('');
      setUsername('');
      setPassword('');
      setLocationId('');
      setIsModalOpen(false);
      setLoading(false);
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: UserStatus) => {
    const res = await toggleUserStatusAction(userId);
    if (res.success) {
      setSupervisors(
        supervisors.map((s) => (s.user_id === userId ? { ...s, status: res.status! } : s))
      );
    }
  };

  const handleDeleteSupervisor = async (userId: string, supName: string) => {
    if (!window.confirm(`Permanently delete supervisor "${supName}"? They will be unassigned from any site.`)) {
      return;
    }
    const res = await deleteSupervisorAction(userId);
    if (!res.success) {
      setError(res.error || 'Failed to delete supervisor.');
      return;
    }
    setSupervisors(supervisors.filter((s) => s.user_id !== userId));
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const copyCredentials = () => {
    if (!createdCredentials) return;
    const text = `CUBIQ Attendance Login:\nURL: ${window.location.origin}${SIGN_IN_PATH}\nUsername: ${createdCredentials.username}\nPassword: ${createdCredentials.plainPassword}\nAssigned Site: ${createdCredentials.locationName || 'To be assigned'}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const activeCount = supervisors.filter((s) => s.status === 'ACTIVE').length;
  const inactiveCount = supervisors.filter((s) => s.status === 'INACTIVE').length;

  const filteredSupervisors = supervisors.filter((s) => {
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const assignedLoc = locations.find((l) => l.supervisor_id === s.user_id);
    return (
      s.name.toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q) ||
      s.user_id.toLowerCase().includes(q) ||
      (assignedLoc && assignedLoc.location_name.toLowerCase().includes(q))
    );
  });

  const handleExportCSV = () => {
    const headers = ['User ID', 'Name', 'Username', 'Role', 'Status', 'Assigned Site Location'];
    const rows = filteredSupervisors.map((s) => {
      const assignedLoc = locations.find((l) => l.supervisor_id === s.user_id);
      return [
        `"${s.user_id}"`,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.username.replace(/"/g, '""')}"`,
        `"${s.role}"`,
        `"${s.status}"`,
        `"${(assignedLoc ? assignedLoc.location_name : 'Unassigned').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cubiq-supervisors-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Alert with generated credentials */}
      {createdCredentials && (
        <div className="p-5 bg-brand-500/10 border border-brand-500/30 rounded-2xl shadow-sm text-storm-900 dark:text-storm-100 space-y-3 backdrop-blur-md transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-brand-500" />
              <h3 className="font-bold text-storm-900 dark:text-white text-sm">
                Supervisor Login Credentials Generated
              </h3>
            </div>
            <button
              onClick={() => setCreatedCredentials(null)}
              className="text-storm-400 hover:text-storm-800 dark:hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-storm-600 dark:text-storm-300">
            Share these login details with <strong>{createdCredentials.name}</strong>. The password
            is stored as an encrypted hash.
          </p>

          <div className="bg-white/90 dark:bg-matte-900/90 p-3 rounded-xl border border-storm-200 dark:border-white/10 font-mono text-xs space-y-1">
            <div>
              <span className="text-storm-500 dark:text-storm-400">Username:</span>{' '}
              <span className="font-bold text-storm-900 dark:text-white">{createdCredentials.username}</span>
            </div>
            <div>
              <span className="text-storm-500 dark:text-storm-400">Password:</span>{' '}
              <span className="font-bold text-brand-600 dark:text-brand-400">{createdCredentials.plainPassword}</span>
            </div>
            {createdCredentials.locationName && (
              <div>
                <span className="text-storm-500 dark:text-storm-400">Assigned Site:</span>{' '}
                <span className="text-storm-800 dark:text-storm-200 font-semibold">{createdCredentials.locationName}</span>
              </div>
            )}
          </div>

          <button
            onClick={copyCredentials}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-white" />
                Copied to Clipboard!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Login Details
              </>
            )}
          </button>
        </div>
      )}

      {/* Toolbar & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-4 rounded-2xl transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-storm-400" />
            <input
              type="text"
              placeholder="Search supervisors..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white placeholder-storm-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-400 hover:text-storm-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter Badges */}
          <div className="flex items-center gap-1.5 bg-storm-100 dark:bg-matte-850 p-1 rounded-xl border border-storm-200 dark:border-white/[0.08]">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
                statusFilter === 'ALL'
                  ? 'bg-white dark:bg-matte-800 text-storm-900 dark:text-white shadow-xs font-semibold'
                  : 'text-storm-600 dark:text-storm-400 hover:text-storm-900 dark:hover:text-white'
              }`}
            >
              All ({supervisors.length})
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
                statusFilter === 'ACTIVE'
                  ? 'bg-white dark:bg-matte-800 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold'
                  : 'text-storm-600 dark:text-storm-400 hover:text-emerald-600'
              }`}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('INACTIVE')}
              className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
                statusFilter === 'INACTIVE'
                  ? 'bg-white dark:bg-matte-800 text-brand-600 dark:text-brand-400 shadow-xs font-semibold'
                  : 'text-storm-600 dark:text-storm-400 hover:text-brand-500'
              }`}
            >
              Inactive ({inactiveCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filteredSupervisors.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-storm-100 hover:bg-storm-200 dark:bg-matte-800 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 rounded-xl text-xs font-semibold shadow-2xs transition border border-storm-200 dark:border-white/10 disabled:opacity-50"
            title="Download CSV report of supervisors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => {
              setError(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Create Supervisor
          </button>
        </div>
      </div>

      {/* Supervisors Table */}
      <div className="glass-panel rounded-2xl overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/70 dark:bg-matte-850/80 text-storm-600 dark:text-storm-400 text-xs font-semibold border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-6 py-3.5">Supervisor Name</th>
                <th className="px-6 py-3.5">Username</th>
                <th className="px-6 py-3.5">Assigned Site Location</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-700 dark:text-storm-300">
              {filteredSupervisors.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-storm-400 dark:text-storm-500 text-sm">
                    {searchTerm || statusFilter !== 'ALL'
                      ? 'No supervisors match your search or filter criteria.'
                      : 'No supervisors found. Click "Create Supervisor" to register one.'}
                  </td>
                </tr>
              ) : (
                filteredSupervisors.map((s) => {
                  const assignedLoc = locations.find((l) => l.supervisor_id === s.user_id);
                  const isActive = s.status === 'ACTIVE';

                  return (
                    <tr key={s.user_id} className="hover:bg-storm-100/50 dark:hover:bg-matte-800/50 transition">
                      <td className="px-6 py-4">
                        <div className="font-bold text-storm-900 dark:text-white flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-brand-500 shrink-0" />
                          {s.name}
                        </div>
                        <span className="text-[10px] font-mono text-storm-400 dark:text-storm-500">ID: {s.user_id}</span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-storm-700 dark:text-storm-300">
                        {s.username}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {assignedLoc ? (
                          <div className="flex items-center gap-1.5 text-storm-800 dark:text-storm-200">
                            <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                            <span>{assignedLoc.location_name}</span>
                          </div>
                        ) : (
                          <span className="text-storm-400 dark:text-storm-500 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isActive
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                              : 'bg-storm-100 dark:bg-matte-800 text-storm-600 dark:text-storm-400 border border-storm-200 dark:border-white/10'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          onClick={() => handleToggleStatus(s.user_id, s.status)}
                          className={`text-xs font-semibold px-3 py-1 rounded-lg border transition ${
                            isActive
                              ? 'text-brand-600 dark:text-brand-400 border-brand-500/30 hover:bg-brand-500/10'
                              : 'text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                          }`}
                        >
                          {isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleDeleteSupervisor(s.user_id, s.name)}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
                          title="Delete Supervisor"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Supervisor */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-brand-500" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">Create Site Supervisor</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-storm-400 hover:text-storm-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Salman (Site Supervisor)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                    Username
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerate}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Auto-Generate
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Auto-generated if left blank"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Password
                </label>
                <input
                  type="text"
                  placeholder="Auto-generated if left blank"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono text-xs"
                />
                <span className="text-[10px] text-storm-500 dark:text-storm-400 mt-0.5 block">
                  Password will be hashed using bcrypt before persisting.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Assign to Work Location
                </label>
                <select
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">-- Select Location --</option>
                  {locations.map((loc) => (
                    <option key={loc.location_id} value={loc.location_id}>
                      {loc.location_name} ({loc.address})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-storm-200 dark:border-white/10 hover:bg-storm-100 dark:hover:bg-matte-800 text-storm-700 dark:text-storm-300 rounded-xl text-sm font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-semibold shadow-xs transition disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Supervisor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
