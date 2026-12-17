'use client';

import { isActiveSite } from '@/lib/sites';
import React, { useState, useMemo } from 'react';
import { Employee, SiteLocation, UserStatus } from '@/types';
import {
  createEmployeeAction,
  updateEmployeeAction,
  deleteEmployeeAction,
  createEmployeePortalAccountAction,
} from '@/app/actions/employees';
import {
  Users,
  Search,
  Filter,
  Phone,
  Briefcase,
  MapPin,
  Plus,
  Download,
  Edit2,
  Trash2,
  X,
  Check,
  AlertCircle,
  Loader2,
  KeyRound,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  locations: SiteLocation[];
  portalEmployeeIds: string[];
}

export default function AdminEmployeesClient({
  employees: initialEmployees,
  locations,
  portalEmployeeIds: initialPortalEmployeeIds,
}: Props) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [portalEmployeeIds, setPortalEmployeeIds] = useState(initialPortalEmployeeIds);
  const [search, setSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('ALL');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form states for Add
  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [locationId, setLocationId] = useState(locations.find(isActiveSite)?.location_id || '');

  // Form states for Edit
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editLocationId, setEditLocationId] = useState('');
  const [editStatus, setEditStatus] = useState<UserStatus>('ACTIVE');

  // Operational states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [portalCredentials, setPortalCredentials] = useState<{
    employeeId: string;
    username: string;
    password: string;
  } | null>(null);
  const [portalLoadingEmployeeId, setPortalLoadingEmployeeId] = useState<string | null>(null);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const matchSearch =
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.employee_id.toLowerCase().includes(search.toLowerCase()) ||
        emp.designation.toLowerCase().includes(search.toLowerCase()) ||
        emp.phone.toLowerCase().includes(search.toLowerCase());

      const matchLocation =
        selectedLocation === 'ALL' || emp.location_id === selectedLocation;

      return matchSearch && matchLocation;
    });
  }, [employees, search, selectedLocation]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId) {
      setError('Please select an assigned work site location.');
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    if (employeeIdInput.trim()) {
      formData.append('employee_id', employeeIdInput.trim().toUpperCase());
    }
    formData.append('name', name);
    formData.append('phone', phone);
    formData.append('designation', designation);
    formData.append('location_id', locationId);

    const res = await createEmployeeAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to add employee');
      setLoading(false);
    } else {
      setEmployees([res.employee!, ...employees]);
      setSuccessMsg(`Employee "${name}" (${res.employee!.employee_id}) added successfully!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      setEmployeeIdInput('');
      setName('');
      setPhone('');
      setDesignation('');
      setIsAddModalOpen(false);
      setLoading(false);
    }
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setEditName(emp.name);
    setEditPhone(emp.phone);
    setEditDesignation(emp.designation);
    setEditLocationId(emp.location_id);
    setEditStatus(emp.status);
    setError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('employee_id', editingEmployee.employee_id);
    formData.append('name', editName);
    formData.append('phone', editPhone);
    formData.append('designation', editDesignation);
    formData.append('location_id', editLocationId);
    formData.append('status', editStatus);

    const res = await updateEmployeeAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to update employee');
      setLoading(false);
    } else {
      setEmployees(
        employees.map((e) =>
          e.employee_id === editingEmployee.employee_id ? res.employee! : e
        )
      );
      setSuccessMsg(`Employee "${editName}" updated successfully!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      setEditingEmployee(null);
      setLoading(false);
    }
  };

  const handleDeleteEmployee = async (emp: Employee) => {
    if (!window.confirm(`Permanently delete employee "${emp.name}" (${emp.employee_id})?`)) {
      return;
    }
    const res = await deleteEmployeeAction(emp.employee_id);
    if (!res.success) {
      setError(res.error || 'Failed to delete employee.');
      return;
    }
    setEmployees(employees.filter((e) => e.employee_id !== emp.employee_id));
    setSuccessMsg(`Employee "${emp.name}" deleted.`);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleCreatePortalAccess = async (employee: Employee) => {
    setError(null);
    setPortalLoadingEmployeeId(employee.employee_id);
    const result = await createEmployeePortalAccountAction(employee.employee_id);
    if (!result.success) {
      setError(result.error || 'Failed to create employee portal access.');
    } else {
      setPortalEmployeeIds((current) => [...current, employee.employee_id]);
      setPortalCredentials({
        employeeId: result.employeeId,
        username: result.username,
        password: result.temporaryPassword,
      });
    }
    setPortalLoadingEmployeeId(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Employee ID',
      'Full Name',
      'Designation',
      'Phone Number',
      'Assigned Location ID',
      'Assigned Location Name',
      'Status',
    ];

    const rows = filteredEmployees.map((e) => [
      e.employee_id,
      `"${e.name}"`,
      `"${e.designation}"`,
      `"${e.phone}"`,
      e.location_id,
      `"${e.location_name || ''}"`,
      e.status,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cubiq_employees_directory_${selectedLocation}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Success Notification */}
      {successMsg && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-sm font-medium text-emerald-800 dark:text-emerald-200 flex items-center justify-between backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-500" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)}>
            <X className="w-4 h-4 text-storm-400 hover:text-storm-800 dark:hover:text-white" />
          </button>
        </div>
      )}

      {portalCredentials && (
        <section
          aria-live="polite"
          className="rounded-xl border border-amber-400/40 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold">Employee portal access created</h2>
              <p className="mt-1 text-xs">
                Share these sign-in details securely. The temporary password is shown only once.
              </p>
              <p className="mt-2 font-mono text-xs">
                Employee: {portalCredentials.employeeId} · Username: {portalCredentials.username} ·
                Temporary password: {portalCredentials.password}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPortalCredentials(null)}
              className="rounded-lg p-1 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              aria-label="Dismiss temporary credentials"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {error && !isAddModalOpen && !editingEmployee && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Search and Filters Bar with Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 glass-panel p-4 rounded-2xl">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-storm-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search by name, ID, phone, or designation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white placeholder:text-storm-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-storm-400 shrink-0" />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl px-3 py-2 text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="ALL">All Work Locations ({employees.length})</option>
              {locations.map((loc) => {
                const count = employees.filter((e) => e.location_id === loc.location_id).length;
                return (
                  <option key={loc.location_id} value={loc.location_id}>
                    {loc.location_name} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-storm-100 dark:bg-matte-800 hover:bg-storm-200 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 rounded-xl text-sm font-semibold border border-storm-200 dark:border-white/10 transition"
            title="Export filtered directory to CSV"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>

          <button
            onClick={() => {
              setError(null);
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Add Employee
          </button>
        </div>
      </div>

      {/* Directory Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/70 dark:bg-matte-850/80 text-storm-600 dark:text-storm-400 text-xs font-semibold border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-6 py-3.5">Employee ID & Name</th>
                <th className="px-6 py-3.5">Designation</th>
                <th className="px-6 py-3.5">Contact Phone</th>
                <th className="px-6 py-3.5">Assigned Site</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-700 dark:text-storm-300">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-storm-400 dark:text-storm-500 text-sm">
                    No employees matching the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.employee_id} className="hover:bg-storm-100/50 dark:hover:bg-matte-800/50 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-storm-900 dark:text-white">{emp.name}</div>
                      <span className="text-[11px] font-mono text-brand-600 dark:text-brand-400 font-semibold bg-brand-500/10 border border-brand-500/25 px-1.5 py-0.5 rounded">
                        {emp.employee_id}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-storm-700 dark:text-storm-300">
                        <Briefcase className="w-3.5 h-3.5 text-storm-400" />
                        <span>{emp.designation}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-storm-700 dark:text-storm-300">
                        <Phone className="w-3.5 h-3.5 text-storm-400" />
                        <span>{emp.phone}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-storm-800 dark:text-storm-200">
                        <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                        <span>{emp.location_name || emp.location_id}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          emp.status === 'ACTIVE'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                            : 'bg-storm-100 dark:bg-matte-800 text-storm-600 dark:text-storm-400 border border-storm-200 dark:border-white/10'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap space-x-1.5">
                      {portalEmployeeIds.includes(emp.employee_id) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          Portal enabled
                        </span>
                      ) : emp.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          disabled={portalLoadingEmployeeId === emp.employee_id}
                          onClick={() => handleCreatePortalAccess(emp)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-brand-800 dark:text-brand-300 hover:bg-brand-500/10 rounded-lg transition border border-brand-500/30 disabled:opacity-50"
                        >
                          {portalLoadingEmployeeId === emp.employee_id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <KeyRound className="h-3.5 w-3.5" />
                          )}
                          Create login
                        </button>
                      ) : null}
                      <button
                        onClick={() => openEditModal(emp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-storm-700 dark:text-storm-200 hover:text-storm-900 dark:hover:text-white hover:bg-storm-100 dark:hover:bg-matte-800 rounded-lg transition border border-storm-200 dark:border-white/10"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteEmployee(emp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-lg transition border border-red-500/30"
                        title="Delete Employee"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Employee */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-500" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">Add New Employee</h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-storm-400 hover:text-storm-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Employee ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. CI25-001 (auto-generated if blank)"
                  value={employeeIdInput}
                  onChange={(e) => setEmployeeIdInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono uppercase bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Md Afnan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. +91 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Designation / Role *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Modular Specialist, Carpenter, Electrician"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Assigned Work Location *
                </label>
                <select
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">-- Select Work Site Location --</option>
                  {locations.filter(isActiveSite).map((loc) => (
                    <option key={loc.location_id} value={loc.location_id}>
                      {loc.location_name} ({loc.address})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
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
                  Register Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Employee */}
      {editingEmployee && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-brand-500" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">Edit Employee Profile</h3>
              </div>
              <button
                onClick={() => setEditingEmployee(null)}
                className="text-storm-400 hover:text-storm-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Employee ID
                </label>
                <input
                  type="text"
                  disabled
                  value={editingEmployee.employee_id}
                  className="mt-1 w-full px-3 py-2 text-sm bg-storm-100 dark:bg-matte-800 border border-storm-200 dark:border-white/10 rounded-lg text-storm-500 dark:text-storm-400 font-mono cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Designation *
                </label>
                <input
                  type="text"
                  required
                  value={editDesignation}
                  onChange={(e) => setEditDesignation(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Assigned Work Location *
                </label>
                <select
                  value={editLocationId}
                  onChange={(e) => setEditLocationId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {locations.filter(loc => isActiveSite(loc) || loc.location_id === editingEmployee.location_id).map((loc) => (
                    <option key={loc.location_id} value={loc.location_id}>
                      {loc.location_name} ({loc.address}){!isActiveSite(loc) && ' · Closed'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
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
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
