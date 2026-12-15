'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { EmailLogRecord, Employee, SiteLocation, UserRole, UserStatus } from '@/types';
import {
  SafeAccountUser,
  createAccountByAdministratorAction,
  deleteAccountByAdministratorAction,
  sendTestEmailByAdministratorAction,
  toggleAccountStatusByAdministratorAction,
  updateAccountByAdministratorAction,
} from '@/app/actions/administrator';
import { formatRoleLabel, getPortalLogin, getRolePortal } from '@/lib/roles';
import PageHeader from '@/components/ui/PageHeader';
import KpiCard from '@/components/ui/KpiCard';
import FilterBar from '@/components/ui/FilterBar';
import StatusBadge from '@/components/ui/StatusBadge';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import {
  KeyRound,
  ShieldCheck,
  Users,
  UserCheck,
  UserRound,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  MapPin,
  Boxes,
  CalendarCheck,
  Banknote,
  FileSpreadsheet,
  Sliders,
  Compass,
  ArrowRight,
  Database,
  Mail,
  Send,
} from 'lucide-react';

interface Props {
  currentUserId: string;
  currentUsername: string;
  initialUsers: SafeAccountUser[];
  employees: Employee[];
  locations: SiteLocation[];
  todayAttendanceCount: number;
  pendingOtCount: number;
  errorLogCount: number;
  activeApiKeyCount: number;
  storageMode: string;
  emailConfigured: boolean;
  emailFrom: string;
  initialEmailLogs: EmailLogRecord[];
}

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  ADMINISTRATOR:
    'bg-[#C2410C]/15 text-[#9A2E07] dark:text-[#FFA075] border-[#C2410C]/35',
  ADMIN:
    'bg-purple-500/12 text-purple-800 dark:text-purple-300 border-purple-500/30',
  SUPERVISOR:
    'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30',
  EMPLOYEE:
    'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
};

const MODULE_LINKS = [
  { href: '/admin', label: 'Overview', desc: 'Daily KPIs & site breakdown', icon: Boxes },
  { href: '/admin/attendance', label: 'Attendance & OT', desc: 'Logs, corrections & overtime', icon: CalendarCheck },
  { href: '/admin/locations', label: 'Sites & Geofences', desc: 'GPS boundaries & shifts', icon: MapPin },
  { href: '/admin/supervisors', label: 'Supervisors', desc: 'Field supervisor accounts', icon: ShieldCheck },
  { href: '/admin/employees', label: 'Employees', desc: 'Workforce directory & logins', icon: Users },
  { href: '/admin/payroll', label: 'Payroll & Salary', desc: 'Payslips & finalized runs', icon: Banknote },
  { href: '/admin/reports', label: 'Reports & Export', desc: 'CSV & monthly attendance sheets', icon: FileSpreadsheet },
  { href: '/admin/system', label: 'System & Backups', desc: 'JSON backups, API keys & logs', icon: Sliders },
  { href: '/supervisor', label: 'Field Portal', desc: 'Live supervisor check-in view', icon: Compass },
];

export default function AdministratorClient({
  currentUserId,
  currentUsername,
  initialUsers,
  employees: initialEmployees,
  locations: initialLocations,
  todayAttendanceCount,
  pendingOtCount,
  errorLogCount,
  activeApiKeyCount,
  storageMode,
  emailConfigured,
  emailFrom,
  initialEmailLogs,
}: Props) {
  const [users, setUsers] = useState<SafeAccountUser[]>(initialUsers);
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [locations, setLocations] = useState<SiteLocation[]>(initialLocations);
  const [emailLogs] = useState<EmailLogRecord[]>(initialEmailLogs);

  const [testEmailTo, setTestEmailTo] = useState('');
  const [testEmailLoading, setTestEmailLoading] = useState(false);

  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Credentials popup after create or password reset
  const [credentialsBanner, setCredentialsBanner] = useState<{
    title: string;
    name: string;
    role: UserRole;
    username: string;
    password: string;
    extra?: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>('ADMIN');
  const [createName, setCreateName] = useState('');
  const [createUsername, setCreateUsername] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(false);
  const [createPassword, setCreatePassword] = useState('');
  const [createStatus, setCreateStatus] = useState<UserStatus>('ACTIVE');
  const [createLocationId, setCreateLocationId] = useState(initialLocations[0]?.location_id || '');
  const [employeeMode, setEmployeeMode] = useState<'NEW' | 'LINK'>('NEW');
  const [createEmpId, setCreateEmpId] = useState('');
  const [createPhone, setCreatePhone] = useState('');
  const [createDesignation, setCreateDesignation] = useState('');
  const [existingEmployeeId, setExistingEmployeeId] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit Modal
  const [editingUser, setEditingUser] = useState<SafeAccountUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editEmailAlerts, setEditEmailAlerts] = useState(true);
  const [editRole, setEditRole] = useState<UserRole>('ADMIN');
  const [editStatus, setEditStatus] = useState<UserStatus>('ACTIVE');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editLocationId, setEditLocationId] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  const roleCounts = useMemo(() => {
    return {
      ALL: users.length,
      ADMINISTRATOR: users.filter((u) => u.role === 'ADMINISTRATOR').length,
      ADMIN: users.filter((u) => u.role === 'ADMIN').length,
      SUPERVISOR: users.filter((u) => u.role === 'SUPERVISOR').length,
      EMPLOYEE: users.filter((u) => u.role === 'EMPLOYEE').length,
    };
  }, [users]);

  const unlinkedEmployees = useMemo(() => {
    const linked = new Set(
      users.filter((u) => u.role === 'EMPLOYEE' && u.employee_id).map((u) => u.employee_id!)
    );
    return employees.filter((e) => !linked.has(e.employee_id));
  }, [employees, users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      const assignedLoc = locations.find((l) => l.supervisor_id === u.user_id);
      const linkedEmp = u.employee_id
        ? employees.find((e) => e.employee_id === u.employee_id)
        : undefined;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        u.user_id.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.employee_id && u.employee_id.toLowerCase().includes(q)) ||
        (assignedLoc && assignedLoc.location_name.toLowerCase().includes(q)) ||
        (linkedEmp && linkedEmp.designation.toLowerCase().includes(q))
      );
    });
  }, [users, roleFilter, search, locations, employees]);

  const openCreateModal = (presetRole: UserRole) => {
    setCreateRole(presetRole);
    setCreateName('');
    setCreateUsername('');
    setCreateEmail('');
    setSendWelcomeEmail(true);
    setCreatePassword('');
    setCreateStatus('ACTIVE');
    setCreateLocationId(locations[0]?.location_id || '');
    setEmployeeMode('NEW');
    setCreateEmpId('');
    setCreatePhone('');
    setCreateDesignation('');
    setExistingEmployeeId(unlinkedEmployees[0]?.employee_id || '');
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleAutoGenerateCreds = () => {
    const baseSource =
      createRole === 'EMPLOYEE' && employeeMode === 'LINK' && existingEmployeeId
        ? existingEmployeeId
        : createName || createRole.toLowerCase();
    const clean = baseSource.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user';
    const rand = Math.floor(100 + Math.random() * 900);
    setCreateUsername(
      createRole === 'EMPLOYEE' && employeeMode === 'LINK' && existingEmployeeId
        ? existingEmployeeId.toLowerCase()
        : `${clean.slice(0, 16)}${rand}`
    );
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789@#';
    let pass =
      createRole === 'ADMINISTRATOR'
        ? 'Mast@'
        : createRole === 'ADMIN'
        ? 'Adm@'
        : createRole === 'SUPERVISOR'
        ? 'Sup@'
        : 'Emp@';
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCreatePassword(pass);
    setCreateError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);

    const formData = new FormData();
    formData.append('role', createRole);
    formData.append('name', createName);
    formData.append('username', createUsername);
    formData.append('email', createEmail.trim());
    formData.append('send_welcome_email', sendWelcomeEmail ? 'true' : 'false');
    formData.append('password', createPassword);
    formData.append('status', createStatus);

    if (createRole === 'SUPERVISOR') {
      formData.append('location_id', createLocationId);
    }
    if (createRole === 'EMPLOYEE') {
      formData.append('employee_mode', employeeMode);
      if (employeeMode === 'LINK') {
        formData.append('existing_employee_id', existingEmployeeId);
        const target = employees.find((emp) => emp.employee_id === existingEmployeeId);
        if (target && !createName.trim()) {
          formData.set('name', target.name);
        }
      } else {
        if (createEmpId.trim()) formData.append('employee_id', createEmpId.trim().toUpperCase());
        formData.append('phone', createPhone);
        formData.append('designation', createDesignation);
        formData.append('location_id', createLocationId);
      }
    }

    const res = await createAccountByAdministratorAction(formData);
    setCreateLoading(false);

    if (!res.success || !res.user) {
      setCreateError(res.error || 'Could not create account.');
      return;
    }

    setUsers((prev) => [res.user!, ...prev]);
    if (res.employee) {
      setEmployees((prev) => [res.employee!, ...prev]);
    }
    if (res.user.role === 'SUPERVISOR' && createLocationId) {
      setLocations((prev) =>
        prev.map((loc) =>
          loc.location_id === createLocationId
            ? { ...loc, supervisor_id: res.user!.user_id, supervisor_name: res.user!.name }
            : loc
        )
      );
    }

    setCredentialsBanner({
      title: `${formatRoleLabel(res.user.role)} Account Created`,
      name: res.user.name,
      role: res.user.role,
      username: res.user.username,
      password: res.plainPassword || '',
      extra: [
        res.locationName ? `Site: ${res.locationName}` : '',
        res.user.employee_id ? `Employee ID: ${res.user.employee_id}` : '',
        res.emailSent ? `Welcome email sent to ${res.user.email}` : '',
        res.emailError ? `Email notice: ${res.emailError}` : '',
      ]
        .filter(Boolean)
        .join(' • ') || undefined,
    });
    setCopiedCreds(false);
    setCreateOpen(false);
  };

  const openEditModal = (user: SafeAccountUser) => {
    const assignedLoc = locations.find((l) => l.supervisor_id === user.user_id);
    setEditingUser(user);
    setEditName(user.name);
    setEditUsername(user.username);
    setEditEmail(user.email || '');
    setEditEmailAlerts(user.email_alerts ?? true);
    setEditRole(user.role);
    setEditStatus(user.status);
    setEditNewPassword('');
    setEditLocationId(assignedLoc?.location_id || '');
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditLoading(true);
    setEditError(null);

    const formData = new FormData();
    formData.append('user_id', editingUser.user_id);
    formData.append('name', editName);
    formData.append('username', editUsername);
    formData.append('email', editEmail.trim());
    formData.append('email_alerts', editEmailAlerts ? 'true' : 'false');
    formData.append('role', editRole);
    formData.append('status', editStatus);
    if (editNewPassword.trim()) {
      formData.append('new_password', editNewPassword.trim());
    }
    if (editRole === 'SUPERVISOR') {
      formData.append('location_id', editLocationId);
    }
    if (editingUser.employee_id) {
      formData.append('employee_id', editingUser.employee_id);
    }

    const res = await updateAccountByAdministratorAction(formData);
    setEditLoading(false);

    if (!res.success || !res.user) {
      setEditError(res.error || 'Failed to update account.');
      return;
    }

    setUsers((prev) => prev.map((u) => (u.user_id === res.user!.user_id ? res.user! : u)));
    if (res.user.role === 'SUPERVISOR') {
      setLocations((prev) =>
        prev.map((loc) => {
          if (loc.location_id === editLocationId) {
            return { ...loc, supervisor_id: res.user!.user_id, supervisor_name: res.user!.name };
          }
          if (loc.supervisor_id === res.user!.user_id) {
            return { ...loc, supervisor_id: '', supervisor_name: 'Unassigned' };
          }
          return loc;
        })
      );
    }

    if (res.resetPassword) {
      setCredentialsBanner({
        title: 'Password Updated',
        name: res.user.name,
        role: res.user.role,
        username: res.user.username,
        password: res.resetPassword,
      });
      setCopiedCreds(false);
    } else {
      setFeedback({ type: 'success', message: `Updated account "${res.user.username}".` });
    }
    setEditingUser(null);
  };

  const handleToggleStatus = async (user: SafeAccountUser) => {
    setRowBusyId(user.user_id);
    setFeedback(null);
    const res = await toggleAccountStatusByAdministratorAction(user.user_id, user.status);
    setRowBusyId(null);
    if (!res.success || !res.status) {
      setFeedback({ type: 'error', message: res.error || 'Failed to update status.' });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.user_id === user.user_id ? { ...u, status: res.status! } : u))
    );
    setFeedback({
      type: 'success',
      message: `${user.name} (${user.username}) is now ${res.status}.`,
    });
  };

  const handleDeleteUser = async (user: SafeAccountUser) => {
    if (
      !window.confirm(
        `Permanently delete ${formatRoleLabel(user.role)} account "${user.name}" (@${user.username})?`
      )
    ) {
      return;
    }
    setRowBusyId(user.user_id);
    setFeedback(null);
    const res = await deleteAccountByAdministratorAction(user.user_id);
    setRowBusyId(null);
    if (!res.success) {
      setFeedback({ type: 'error', message: res.error || 'Failed to delete account.' });
      return;
    }
    setUsers((prev) => prev.filter((u) => u.user_id !== user.user_id));
    setLocations((prev) =>
      prev.map((loc) =>
        loc.supervisor_id === user.user_id
          ? { ...loc, supervisor_id: '', supervisor_name: 'Unassigned' }
          : loc
      )
    );
    setFeedback({ type: 'success', message: `Deleted account @${user.username}.` });
  };

  const copyCredentials = () => {
    if (!credentialsBanner) return;
    const text = [
      `CUBIQ OPS Account Credentials (${formatRoleLabel(credentialsBanner.role)})`,
      `Login URL: ${window.location.origin}${getPortalLogin(getRolePortal(credentialsBanner.role))}`,
      `Name: ${credentialsBanner.name}`,
      `Username: ${credentialsBanner.username}`,
      `Password: ${credentialsBanner.password}`,
      credentialsBanner.extra ? credentialsBanner.extra : '',
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 3000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <KeyRound className="w-3.5 h-3.5" />
            <span>Master Administrator • @{currentUsername}</span>
          </>
        }
        title="Master Control Center"
        description="Unrestricted platform authority to provision and manage Admins, Supervisors, Employees, sites, attendance, payroll, and system security."
        actions={
          <>
            <button
              type="button"
              onClick={() => openCreateModal('ADMIN')}
              className="btn-secondary"
            >
              <ShieldCheck className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D]" />
              <span>New Admin</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('SUPERVISOR')}
              className="btn-secondary"
            >
              <UserCheck className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D]" />
              <span>New Supervisor</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('EMPLOYEE')}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>New Employee / Account</span>
            </button>
          </>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {credentialsBanner && (
        <section
          aria-live="polite"
          className="p-5 bg-safety-500/10 border border-safety-500/35 rounded-2xl shadow-sm space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#C2410C] dark:text-[#FF773D] shrink-0" />
              <div>
                <h2 className="font-bold text-sm text-storm-900 dark:text-white">
                  {credentialsBanner.title}
                </h2>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Credentials for <strong>{credentialsBanner.name}</strong> ({formatRoleLabel(credentialsBanner.role)}).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCredentialsBanner(null)}
              className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:hover:text-white"
              aria-label="Close credentials"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white/95 dark:bg-[#121416] p-3.5 rounded-xl border border-storm-200 dark:border-white/10 font-mono text-xs space-y-1">
            <div>
              <span className="text-storm-500 dark:text-[#A3AAB7]">Username:</span>{' '}
              <span className="font-bold text-storm-900 dark:text-white">
                {credentialsBanner.username}
              </span>
            </div>
            <div>
              <span className="text-storm-500 dark:text-[#A3AAB7]">Password:</span>{' '}
              <span className="font-bold text-[#C2410C] dark:text-[#FF773D]">
                {credentialsBanner.password}
              </span>
            </div>
            {credentialsBanner.extra && (
              <div className="text-storm-600 dark:text-[#C5CBD6]">{credentialsBanner.extra}</div>
            )}
          </div>

          <button type="button" onClick={copyCredentials} className="btn-primary text-xs">
            {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCreds ? 'Copied to Clipboard' : 'Copy Login Credentials'}</span>
          </button>
        </section>
      )}

      {/* System KPI Cards */}
      <section aria-label="Platform overview metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Accounts"
          value={users.length}
          hint={`${roleCounts.ADMINISTRATOR} Master • ${roleCounts.ADMIN} Admin • ${roleCounts.SUPERVISOR} Sup • ${roleCounts.EMPLOYEE} Emp`}
          icon={<ShieldCheck className="w-4 h-4" />}
          accent="orange"
        />
        <KpiCard
          label="Workforce & Sites"
          value={`${employees.length} / ${locations.length}`}
          hint={`${employees.filter((e) => e.status === 'ACTIVE').length} active employees across ${locations.length} sites`}
          icon={<Users className="w-4 h-4" />}
          accent="success"
        />
        <KpiCard
          label="Today Check-Ins"
          value={todayAttendanceCount}
          hint={`${pendingOtCount} overtime request${pendingOtCount === 1 ? '' : 's'} pending review`}
          icon={<CalendarCheck className="w-4 h-4" />}
          accent={pendingOtCount > 0 ? 'warning' : 'default'}
        />
        <KpiCard
          label="System Health"
          value={storageMode.replace('_', ' ').toUpperCase()}
          hint={`${activeApiKeyCount} API key${activeApiKeyCount === 1 ? '' : 's'} • ${errorLogCount} logged error${errorLogCount === 1 ? '' : 's'}`}
          icon={<Database className="w-4 h-4" />}
          accent={errorLogCount > 0 ? 'danger' : 'default'}
        />
      </section>

      {/* Full System Launchpad */}
      <section aria-labelledby="launchpad-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="launchpad-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
              Full Platform Access
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              Jump directly into any operational, payroll, field, or system security workspace.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MODULE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-[#C2410C]/45 transition group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-safety-500/10 border border-safety-500/25 text-[#B83609] dark:text-[#FF773D] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7] group-hover:text-[#B83609] dark:group-hover:text-[#FF773D] transition truncate">
                      {item.label}
                    </div>
                    <div className="text-xs text-storm-600 dark:text-[#A3AAB7] truncate">
                      {item.desc}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-storm-400 group-hover:text-[#C2410C] dark:group-hover:text-[#FF773D] shrink-0 transition" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Unified User & Role Management */}
      <section aria-labelledby="iam-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 id="iam-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
              Identity &amp; Access Directory (All Roles)
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              Create, edit, reset passwords, toggle status, or delete Master Administrators, Admins, Supervisors, and Employee portal accounts.
            </p>
          </div>
        </div>

        <FilterBar
          actions={
            <button
              type="button"
              onClick={() => openCreateModal('ADMIN')}
              className="btn-primary text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Any Account</span>
            </button>
          }
        >
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-storm-400" />
            <input
              type="text"
              placeholder="Search name, username, role, ID, site..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="control-input w-full pl-9 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-400 hover:text-storm-800 dark:hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-storm-100 dark:bg-[#121416] p-1 rounded-xl border border-storm-200 dark:border-white/[0.08]">
            {(['ALL', 'ADMINISTRATOR', 'ADMIN', 'SUPERVISOR', 'EMPLOYEE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRoleFilter(tab)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  roleFilter === tab
                    ? 'bg-white dark:bg-[#22262C] text-storm-900 dark:text-white shadow-2xs'
                    : 'text-storm-600 dark:text-[#A3AAB7] hover:text-storm-900 dark:hover:text-white'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'ADMINISTRATOR' ? 'Master' : tab.charAt(0) + tab.slice(1).toLowerCase()} ({roleCounts[tab]})
              </button>
            ))}
          </div>
        </FilterBar>

        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-storm-100/80 dark:bg-[#121416] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
                <tr>
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-4 py-3.5">Username</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Scope / Link</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-storm-600 dark:text-[#A3AAB7]">
                      No accounts match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const assignedLoc = locations.find((l) => l.supervisor_id === u.user_id);
                    const linkedEmp = u.employee_id
                      ? employees.find((e) => e.employee_id === u.employee_id)
                      : undefined;
                    const isSelf = u.user_id === currentUserId;
                    const isBusy = rowBusyId === u.user_id;

                    return (
                      <tr key={u.user_id} className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 font-bold text-storm-900 dark:text-white">
                            <span>{u.name}</span>
                            {isSelf && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-safety-500/15 text-[#9A2E07] dark:text-[#FFA075] border border-safety-500/30">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-storm-500 dark:text-[#A3AAB7]">
                            {u.user_id}
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-storm-800 dark:text-[#C5CBD6]">
                          <div>{u.username}</div>
                          {u.email && (
                            <div className="text-[11px] font-sans text-storm-500 dark:text-[#A3AAB7] flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[180px]">{u.email}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${ROLE_BADGE_CLASSES[u.role]}`}
                          >
                            {formatRoleLabel(u.role)}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-xs text-storm-700 dark:text-[#C5CBD6]">
                          {u.role === 'ADMINISTRATOR' ? (
                            <span className="font-semibold text-[#9A2E07] dark:text-[#FFA075]">
                              Full Platform &amp; IAM Access
                            </span>
                          ) : u.role === 'ADMIN' ? (
                            <span>All Sites &amp; Operations</span>
                          ) : u.role === 'SUPERVISOR' ? (
                            assignedLoc ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#FF773D]" />
                                {assignedLoc.location_name}
                              </span>
                            ) : (
                              <span className="italic text-storm-500 dark:text-[#A3AAB7]">
                                Unassigned site
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <UserRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              {u.employee_id || 'Unlinked'}
                              {linkedEmp ? ` (${linkedEmp.location_name || linkedEmp.location_id})` : ''}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={u.status} />
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-storm-200 dark:border-white/10 hover:bg-storm-100 dark:hover:bg-white/[0.06] transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || isSelf}
                            onClick={() => handleToggleStatus(u)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition disabled:opacity-40 ${
                              u.status === 'ACTIVE'
                                ? 'border-amber-500/35 text-amber-800 dark:text-amber-300 hover:bg-amber-500/10'
                                : 'border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || isSelf}
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center p-1.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition disabled:opacity-40"
                            title={isSelf ? 'Cannot delete your active account' : 'Delete account'}
                            aria-label={`Delete ${u.username}`}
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
      </section>

      {/* Modal: Create Any Role Account */}
      {createOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Create account"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#C2410C] dark:text-[#FF773D]" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">
                  Create User Account
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {createError && <FeedbackBanner type="error" message={createError} />}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Account Role *
                  </label>
                  <select
                    value={createRole}
                    onChange={(e) => setCreateRole(e.target.value as UserRole)}
                    className="control-input w-full text-xs font-semibold"
                  >
                    <option value="ADMIN">Administrator (ADMIN)</option>
                    <option value="SUPERVISOR">Site Supervisor (SUPERVISOR)</option>
                    <option value="EMPLOYEE">Employee + Portal (EMPLOYEE)</option>
                    <option value="ADMINISTRATOR">Master Administrator (ADMINISTRATOR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Initial Status
                  </label>
                  <select
                    value={createStatus}
                    onChange={(e) => setCreateStatus(e.target.value as UserStatus)}
                    className="control-input w-full text-xs font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>

              {createRole === 'EMPLOYEE' && (
                <div className="p-3 rounded-xl bg-storm-100/80 dark:bg-[#121416] border border-storm-200 dark:border-white/[0.08] space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEmployeeMode('NEW')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition ${
                        employeeMode === 'NEW'
                          ? 'bg-white dark:bg-[#22262C] text-storm-900 dark:text-white shadow-2xs'
                          : 'text-storm-600 dark:text-[#A3AAB7]'
                      }`}
                    >
                      New Employee + Login
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmployeeMode('LINK')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition ${
                        employeeMode === 'LINK'
                          ? 'bg-white dark:bg-[#22262C] text-storm-900 dark:text-white shadow-2xs'
                          : 'text-storm-600 dark:text-[#A3AAB7]'
                      }`}
                    >
                      Link Existing ({unlinkedEmployees.length})
                    </button>
                  </div>

                  {employeeMode === 'LINK' ? (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                        Select Employee Without Login *
                      </label>
                      <select
                        required
                        value={existingEmployeeId}
                        onChange={(e) => {
                          const empId = e.target.value;
                          setExistingEmployeeId(empId);
                          const emp = employees.find((item) => item.employee_id === empId);
                          if (emp) setCreateName(emp.name);
                        }}
                        className="control-input w-full text-xs"
                      >
                        <option value="">-- Select employee --</option>
                        {unlinkedEmployees.map((emp) => (
                          <option key={emp.employee_id} value={emp.employee_id}>
                            {emp.name} ({emp.employee_id} • {emp.location_name || emp.location_id})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                          Employee ID (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="Auto (e.g. CI25-004)"
                          value={createEmpId}
                          onChange={(e) => setCreateEmpId(e.target.value)}
                          className="control-input w-full text-xs font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                          Phone *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="+91 9876543210"
                          value={createPhone}
                          onChange={(e) => setCreatePhone(e.target.value)}
                          className="control-input w-full text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                          Designation *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Site Engineer"
                          value={createDesignation}
                          onChange={(e) => setCreateDesignation(e.target.value)}
                          className="control-input w-full text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                          Work Site *
                        </label>
                        <select
                          required
                          value={createLocationId}
                          onChange={(e) => setCreateLocationId(e.target.value)}
                          className="control-input w-full text-xs"
                        >
                          <option value="">-- Select Site --</option>
                          {locations.map((loc) => (
                            <option key={loc.location_id} value={loc.location_id}>
                              {loc.location_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter full name"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  className="control-input w-full text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Email Address (For Login, Alerts &amp; Reset)
                </label>
                <input
                  type="email"
                  placeholder="name@company.com (optional)"
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  className="control-input w-full text-sm"
                />
                {createEmail.trim() && (
                  <label className="mt-2 flex items-center gap-2 text-xs text-storm-700 dark:text-[#C5CBD6] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendWelcomeEmail}
                      onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                      className="accent-[#C2410C]"
                    />
                    <span>Send welcome email with login credentials via Resend</span>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7]">
                      Username
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateCreds}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B83609] dark:text-[#FF773D] hover:underline"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Auto if blank"
                    value={createUsername}
                    onChange={(e) => setCreateUsername(e.target.value)}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Password
                  </label>
                  <input
                    type="text"
                    placeholder="Auto if blank (min 6 chars)"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
              </div>

              {createRole === 'SUPERVISOR' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Assign to Site Location
                  </label>
                  <select
                    value={createLocationId}
                    onChange={(e) => setCreateLocationId(e.target.value)}
                    className="control-input w-full text-xs"
                  >
                    <option value="">-- Unassigned (assign later) --</option>
                    {locations.map((loc) => (
                      <option key={loc.location_id} value={loc.location_id}>
                        {loc.location_name} ({loc.address})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={createLoading} className="btn-primary">
                  {createLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Create {formatRoleLabel(createRole)}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Account / Reset Password */}
      {editingUser && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit account"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div>
                <h3 className="font-bold text-storm-900 dark:text-white text-base">
                  Edit Account &amp; Access
                </h3>
                <p className="text-xs font-mono text-storm-500 dark:text-[#A3AAB7]">
                  {editingUser.user_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:hover:text-white"
                aria-label="Close edit modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {editError && <FeedbackBanner type="error" message={editError} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="control-input w-full text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="control-input w-full text-sm"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-storm-700 dark:text-[#C5CBD6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editEmailAlerts}
                    onChange={(e) => setEditEmailAlerts(e.target.checked)}
                    className="accent-[#C2410C]"
                  />
                  <span>Enable login, logout &amp; security email alerts</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Role *
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="control-input w-full text-xs font-semibold"
                  >
                    <option value="ADMINISTRATOR">Master Administrator</option>
                    <option value="ADMIN">Administrator</option>
                    <option value="SUPERVISOR">Supervisor</option>
                    <option value="EMPLOYEE">Employee</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Status *
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                    className="control-input w-full text-xs font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>

              {editRole === 'SUPERVISOR' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Assigned Site Location
                  </label>
                  <select
                    value={editLocationId}
                    onChange={(e) => setEditLocationId(e.target.value)}
                    className="control-input w-full text-xs"
                  >
                    <option value="">-- Unassigned --</option>
                    {locations.map((loc) => (
                      <option key={loc.location_id} value={loc.location_id}>
                        {loc.location_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Reset Password (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Leave blank to keep existing password"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  className="control-input w-full text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={editLoading} className="btn-primary">
                  {editLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Service (Resend) & Delivery Logs */}
      <section aria-labelledby="email-service-heading" className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-storm-200 dark:border-white/[0.08] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-safety-500/12 border border-safety-500/30 text-[#B83609] dark:text-[#FF773D] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="email-service-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
                  Transactional Email Service (Resend)
                </h2>
                <StatusBadge
                  status={emailConfigured ? 'ACTIVE' : 'INACTIVE'}
                  label={emailConfigured ? 'Connected' : 'Not Configured'}
                />
              </div>
              <p className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                Sender: <span className="font-mono font-semibold">{emailFrom}</span> · Optional sign-in alerts and administrator-issued credentials.
              </p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              setTestEmailLoading(true);
              const res = await sendTestEmailByAdministratorAction(testEmailTo);
              setTestEmailLoading(false);
              if (!res.success) {
                setFeedback({ type: 'error', message: res.error || 'Failed to send test email.' });
              } else {
                setFeedback({
                  type: 'success',
                  message: `Test email dispatched to ${testEmailTo} (ID: ${res.providerId || 'ok'}).`,
                });
                setTestEmailTo('');
              }
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <input
              type="email"
              required
              placeholder="Send test email to..."
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              className="control-input text-xs min-w-[210px]"
            />
            <button type="submit" disabled={testEmailLoading} className="btn-primary text-xs shrink-0">
              {testEmailLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Test Email</span>
            </button>
          </form>
        </div>

        {emailLogs.length === 0 ? (
          <p className="text-xs text-storm-600 dark:text-[#A3AAB7] py-2">
            No emails dispatched yet. Link an email in Account Settings or send a test email above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-storm-600 dark:text-[#A3AAB7] border-b border-storm-200 dark:border-white/[0.08]">
                <tr>
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06]">
                {emailLogs.slice(0, 10).map((log) => (
                  <tr key={log.email_id}>
                    <td className="py-2.5 pr-4 font-mono">{log.to_email}</td>
                    <td className="py-2.5 pr-4 font-semibold">{log.event_type}</td>
                    <td className="py-2.5 pr-4 truncate max-w-[220px]" title={log.error || log.subject}>
                      {log.subject}
                      {log.error ? <span className="block text-[11px] text-red-500">{log.error}</span> : null}
                    </td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        status={
                          log.status === 'SENT'
                            ? 'ACTIVE'
                            : log.status === 'FAILED'
                            ? 'ABSENT'
                            : 'PENDING'
                        }
                        label={log.status}
                      />
                    </td>
                    <td className="py-2.5 font-mono text-storm-500 dark:text-[#A3AAB7]">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
