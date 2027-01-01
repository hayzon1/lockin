import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Sheet from '../components/Sheet';
import type { AdminUserItem } from '../types';
import {
  ShieldAlert,
  Users,
  CheckCircle2,
  Calendar,
  Sparkles,
  TrendingUp,
  Search,
  UserCheck,
  ShieldCheck,
  Filter,
  Trash2,
  Clock,
  UserX,
} from 'lucide-react';

// Keep in step with AdminService.INACTIVE_DAYS and NOTICE_DAYS on the server.
const INACTIVE_DAYS = 90;
const NOTICE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function daysSince(iso: string | null): number | null {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS) : null;
}

function lastActiveLabel(iso: string | null): string {
  const d = daysSince(iso);
  if (d === null) return 'Never';
  if (d <= 0) return 'Today';
  if (d === 1) return 'Yesterday';
  if (d < 30) return `${d} days ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${Math.floor(d / 365)} yr ago`;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

type ActivityFilter = 'ALL' | 'INACTIVE' | 'SCHEDULED';

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ADMIN' | 'USER'>('ALL');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('ALL');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmSchedule, setConfirmSchedule] = useState(false);
  const [toDelete, setToDelete] = useState<AdminUserItem | null>(null);
  const [typedEmail, setTypedEmail] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { user: me } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['adminStats'],
    queryFn: api.getAdminStats,
  });

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: api.getAdminUsers,
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      api.updateUserRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
    },
  });

  const refreshUsers = () => {
    queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
    queryClient.invalidateQueries({ queryKey: ['adminStats'] });
  };
  const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

  const deleteMutation = useMutation({
    meta: { inlineError: true },
    mutationFn: ({ id, email }: { id: string; email: string }) => api.adminDeleteUser(id, email),
    onSuccess: (_d, v) => {
      setToDelete(null);
      setTypedEmail('');
      setNotice(`Deleted ${v.email}.`);
      refreshUsers();
    },
    onError: (e) => setActionError(errorText(e)),
  });

  const scheduleMutation = useMutation({
    meta: { inlineError: true },
    mutationFn: (ids: string[]) => api.scheduleUserDeletion(ids),
    onSuccess: (r) => {
      setConfirmSchedule(false);
      setSelected(new Set());
      setNotice(
        `${r.scheduled} account${r.scheduled === 1 ? '' : 's'} emailed and set to be deleted in ${NOTICE_DAYS} days` +
          (r.skipped ? `. ${r.skipped} skipped (admin, already scheduled or active recently).` : '.')
      );
      refreshUsers();
    },
    onError: (e) => setActionError(errorText(e)),
  });

  const cancelMutation = useMutation({
    meta: { inlineError: true },
    mutationFn: (id: string) => api.cancelUserDeletion(id),
    onSuccess: refreshUsers,
    onError: (e) => setNotice(errorText(e)),
  });

  const isInactive = (u: AdminUserItem) => (daysSince(u.lastActiveAt) ?? 0) >= INACTIVE_DAYS;
  // Who can be scheduled: inactive, not an admin, not you, not already scheduled.
  const canSchedule = (u: AdminUserItem) =>
    isInactive(u) && u.role !== 'ADMIN' && u.id !== me?.id && !u.deletionScheduledAt;
  const canDelete = (u: AdminUserItem) => u.role !== 'ADMIN' && u.id !== me?.id;

  const inactiveCount = users.filter(isInactive).length;
  const scheduledCount = users.filter((u) => u.deletionScheduledAt).length;

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.fullName && u.fullName.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesActivity =
      activityFilter === 'ALL' ||
      (activityFilter === 'INACTIVE' && isInactive(u)) ||
      (activityFilter === 'SCHEDULED' && !!u.deletionScheduledAt);

    return matchesSearch && matchesRole && matchesActivity;
  });

  const selectable = filteredUsers.filter(canSchedule);
  const allSelected = selectable.length > 0 && selectable.every((u) => selected.has(u.id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(selectable.map((u) => u.id)));

  const formatGender = (gender: string | null) => {
    if (!gender) return 'Unspecified';
    switch (gender) {
      case 'MALE':
        return 'Male';
      case 'FEMALE':
        return 'Female';
      case 'NON_BINARY':
        return 'Non-Binary';
      case 'PREFER_NOT_TO_SAY':
        return 'Not Disclosed';
      default:
        return gender;
    }
  };

  const handleRoleToggle = (userId: string, currentRole: string) => {
    const newRole = currentRole === 'ADMIN' ? 'USER' : 'ADMIN';
    if (confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
      updateRoleMutation.mutate({ userId, role: newRole });
    }
  };

  if (statsLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-zinc-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 text-purple-600 dark:text-purple-400" />
          <span>Platform Administration & User Monitoring</span>
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Monitor user registrations, user demographics (age, gender), habit runs, and system-wide activity.
        </p>
      </div>

      {/* KPI Stats Grid */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 shadow-sm dark:shadow-none backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Registered</span>
              <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">{stats.totalUsers}</div>
            <p className="text-[11px] text-zinc-500 mt-1">
              {stats.verifiedUsers} verified ({stats.totalUsers > 0 ? ((stats.verifiedUsers / stats.totalUsers) * 100).toFixed(0) : 0}%)
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 shadow-sm dark:shadow-none backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Active Habit Runs</span>
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">{stats.activePeriods}</div>
            <p className="text-[11px] text-zinc-500 mt-1">
              {stats.totalPeriods} total created periods
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 shadow-sm dark:shadow-none backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Check-Ins Logged</span>
              <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">{stats.totalHabitCompletions}</div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Across all habits & tracking days
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 shadow-sm dark:shadow-none backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Average User Age</span>
              <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            </div>
            <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight">
              {stats.averageAge !== null ? `${stats.averageAge.toFixed(0)} yrs` : 'N/A'}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Demographic average from profiles
            </p>
          </div>
        </div>
      )}

      {/* Demographics Summary Card */}
      {stats && stats.genderDistribution && (
        <div className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 shadow-sm dark:shadow-none">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span>Gender Distribution</span>
          </h3>
          <div className="flex flex-wrap gap-3">
            {Object.entries(stats.genderDistribution).map(([genderKey, count]) => {
              const label = formatGender(genderKey);
              const pct = stats.totalUsers > 0 ? ((count / stats.totalUsers) * 100).toFixed(0) : '0';
              return (
                <div
                  key={genderKey}
                  className="px-4 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3"
                >
                  <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">{label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Users Table Card */}
      <div className="border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900/40 shadow-sm dark:shadow-none overflow-hidden">
        {/* Table Controls */}
        <div className="p-5 border-b border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">Registered Users Directory</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Listing {filteredUsers.length} of {users.length} registered accounts
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            {/* Search */}
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search email or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-zinc-900 dark:text-zinc-200 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-purple-500 w-full sm:w-60"
              />
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-2.5 py-2 sm:py-1.5">
              <Filter className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'ALL' | 'ADMIN' | 'USER')}
                className="bg-transparent text-xs text-zinc-700 dark:text-zinc-300 focus:outline-none cursor-pointer w-full sm:w-auto"
              >
                <option value="ALL">All Roles</option>
                <option value="ADMIN">Admins</option>
                <option value="USER">Standard Users</option>
              </select>
            </div>

            {/* Activity Filter */}
            <div className="flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-2.5 py-2 sm:py-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
              <select
                value={activityFilter}
                onChange={(e) => {
                  setActivityFilter(e.target.value as ActivityFilter);
                  setSelected(new Set());
                }}
                className="bg-transparent text-xs text-zinc-700 dark:text-zinc-300 focus:outline-none cursor-pointer w-full sm:w-auto"
              >
                <option value="ALL">Any activity</option>
                <option value="INACTIVE">Inactive {INACTIVE_DAYS}+ days ({inactiveCount})</option>
                <option value="SCHEDULED">Set to be deleted ({scheduledCount})</option>
              </select>
            </div>
          </div>
        </div>

        {notice && (
          <div className="mx-5 mt-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer" aria-label="Dismiss">✕</button>
          </div>
        )}

        {activityFilter === 'INACTIVE' && (
          <div className="mx-5 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-200">
            <span>
              These accounts haven't used LOCKIN in {INACTIVE_DAYS}+ days. Pick the ones to clear out: each gets an email and
              has {NOTICE_DAYS} days to sign in before the account is deleted.
            </span>
            <button
              type="button"
              disabled={selected.size === 0}
              onClick={() => { setActionError(null); setConfirmSchedule(true); }}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-zinc-950 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <UserX className="w-3.5 h-3.5" /> Warn and schedule ({selected.size})
            </button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 dark:bg-zinc-950/50 text-zinc-500 dark:text-zinc-400 uppercase text-[10px] tracking-wider border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                {activityFilter === 'INACTIVE' && (
                  <th className="pl-5 py-3 w-8">
                    <input type="checkbox" aria-label="Select all" checked={allSelected} disabled={selectable.length === 0} onChange={toggleAll} className="accent-amber-500 cursor-pointer" />
                  </th>
                )}
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Demographics</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Verification</th>
                <th className="px-5 py-3">Active Habit Run</th>
                <th className="px-5 py-3">Habits / Checks</th>
                <th className="px-5 py-3">Registered</th>
                <th className="px-5 py-3">Last active</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/60 text-zinc-700 dark:text-zinc-300">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={activityFilter === 'INACTIVE' ? 10 : 9} className="px-5 py-8 text-center text-zinc-500">
                    No users match your current filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors">
                    {activityFilter === 'INACTIVE' && (
                      <td className="pl-5 py-3.5 w-8">
                        <input
                          type="checkbox"
                          aria-label={`Select ${u.email}`}
                          checked={selected.has(u.id)}
                          disabled={!canSchedule(u)}
                          onChange={() => toggle(u.id)}
                          className="accent-amber-500 cursor-pointer disabled:opacity-30"
                        />
                      </td>
                    )}
                    {/* User info */}
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-zinc-900 dark:text-white">{u.fullName || 'No name'}</div>
                      <div className="font-mono text-zinc-500 dark:text-zinc-400 text-[11px]">{u.email}</div>
                    </td>

                    {/* Demographics */}
                    <td className="px-5 py-3.5">
                      <div className="text-zinc-700 dark:text-zinc-200">
                        {u.age ? `${u.age} yrs` : '—'} • {formatGender(u.gender)}
                      </div>
                    </td>

                    {/* Role */}
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          u.role === 'ADMIN'
                            ? 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/30'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700/60'
                        }`}
                      >
                        {u.role === 'ADMIN' && <ShieldCheck className="w-3 h-3" />}
                        {u.role}
                      </span>
                    </td>

                    {/* Email Verification */}
                    <td className="px-5 py-3.5">
                      {u.emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <UserCheck className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </td>

                    {/* Active Period */}
                    <td className="px-5 py-3.5">
                      {u.activePeriodName ? (
                        <div>
                          <span className="text-zinc-900 dark:text-zinc-100 font-medium">{u.activePeriodName}</span>
                          <span className="text-zinc-500 text-[10px] block">
                            {u.activePeriodDays ? `${u.activePeriodDays} days` : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-600">None</span>
                      )}
                    </td>

                    {/* Habits / Checks */}
                    <td className="px-5 py-3.5">
                      <span className="text-zinc-800 dark:text-zinc-200 font-medium">{u.totalHabitsCount} habits</span>
                      <span className="text-zinc-500 text-[10px] block">
                        {u.totalCompletionsCount} check-ins
                      </span>
                    </td>

                    {/* Registration date */}
                    <td className="px-5 py-3.5 text-zinc-500 text-[11px]">
                      {new Date(u.createdAt).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>

                    {/* Last active, and a pending deletion */}
                    <td className="px-5 py-3.5 text-[11px]">
                      <span className={isInactive(u) ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500'}>
                        {lastActiveLabel(u.lastActiveAt)}
                      </span>
                      {u.deletionScheduledAt && (
                        <span className="mt-1 flex items-center gap-1.5 text-[10px] text-rose-600 dark:text-rose-400">
                          Deletes {shortDate(u.deletionScheduledAt)}
                          <button
                            type="button"
                            onClick={() => cancelMutation.mutate(u.id)}
                            disabled={cancelMutation.isPending}
                            className="underline underline-offset-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col items-end gap-1.5">
                      <button
                        onClick={() => handleRoleToggle(u.id, u.role)}
                        disabled={updateRoleMutation.isPending}
                        className="whitespace-nowrap px-2.5 py-1 rounded-lg text-[10px] font-medium border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        title={u.role === 'ADMIN' ? 'Demote to USER' : 'Promote to ADMIN'}
                      >
                        {u.role === 'ADMIN' ? 'Demote' : 'Make Admin'}
                      </button>
                      {canDelete(u) && (
                        <button
                          type="button"
                          onClick={() => { setActionError(null); setTypedEmail(''); setToDelete(u); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete this account now"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete one account now */}
      {toDelete && (
        <Sheet
          title="Delete this account?"
          icon={<Trash2 className="w-5 h-5 text-rose-500" />}
          onClose={() => setToDelete(null)}
          scrollKey={actionError}
          onSubmit={(e) => {
            e.preventDefault();
            setActionError(null);
            deleteMutation.mutate({ id: toDelete.id, email: typedEmail.trim() });
          }}
          footer={
            <>
              <button
                type="button"
                onClick={() => setToDelete(null)}
                className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleteMutation.isPending || typedEmail.trim().toLowerCase() !== toDelete.email.toLowerCase()}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete for good'}
              </button>
            </>
          }
        >
          {actionError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs rounded-xl">{actionError}</div>
          )}
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            <span className="font-semibold text-zinc-900 dark:text-white">{toDelete.fullName || toDelete.email}</span> and all of
            their habit runs, check-ins, goals, tasks and stories will be deleted right now. They won't get an email, and this
            can't be undone.
          </p>
          <p className="text-xs text-zinc-500">
            Use this for spam or abuse. For people who've just gone quiet, use the Inactive filter instead so they get a warning first.
          </p>
          <label className="block">
            <span className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1.5">
              Type <span className="font-mono text-zinc-900 dark:text-zinc-100">{toDelete.email}</span> to confirm
            </span>
            <input
              value={typedEmail}
              onChange={(e) => setTypedEmail(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </label>
        </Sheet>
      )}

      {/* Warn the selected inactive accounts */}
      {confirmSchedule && (
        <Sheet
          title={`Warn ${selected.size} account${selected.size === 1 ? '' : 's'}?`}
          icon={<UserX className="w-5 h-5 text-amber-500" />}
          onClose={() => setConfirmSchedule(false)}
          scrollKey={actionError}
          onSubmit={(e) => {
            e.preventDefault();
            setActionError(null);
            scheduleMutation.mutate([...selected]);
          }}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirmSchedule(false)}
                className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={scheduleMutation.isPending}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {scheduleMutation.isPending ? 'Sending...' : 'Send warnings'}
              </button>
            </>
          }
        >
          {actionError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs rounded-xl">{actionError}</div>
          )}
          <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
            <li>Each person gets an email saying their account will be deleted on{' '}
              <span className="font-semibold text-zinc-900 dark:text-white">{shortDate(new Date(Date.now() + NOTICE_DAYS * DAY_MS).toISOString())}</span>.
            </li>
            <li>If they sign in before then, nothing happens and their account stays.</li>
            <li>If they don't, it's deleted that night with everything in it.</li>
            <li>You can cancel any of them from the "Set to be deleted" filter.</li>
          </ul>
        </Sheet>
      )}
    </div>
  );
}
