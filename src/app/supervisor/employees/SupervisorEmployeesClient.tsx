'use client';

import React, { useState } from 'react';
import { SiteLocation, Employee, UserStatus } from '@/types';
import { createEmployeeAction, updateEmployeeAction } from '@/app/actions/employees';
import {
  Users,
  Plus,
  Edit2,
  Phone,
  Briefcase,
  MapPin,
  Check,
  X,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface Props {
  assignedLocation: SiteLocation | null;
  initialEmployees: Employee[];
}

export default function SupervisorEmployeesClient({
  assignedLocation,
  initialEmployees,
}: Props) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editStatus, setEditStatus] = useState<UserStatus>('ACTIVE');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignedLocation) {
      setError('No assigned work location found.');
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
    formData.append('location_id', assignedLocation.location_id);

    const res = await createEmployeeAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to add employee');
      setLoading(false);
    } else {
      setEmployees([res.employee!, ...employees]);
      setSuccessMsg(`Employee ${name} added successfully! (ID: ${res.employee!.employee_id})`);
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
    setEditStatus(emp.status);
    setError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee || !assignedLocation) return;

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('employee_id', editingEmployee.employee_id);
    formData.append('name', editName);
    formData.append('phone', editPhone);
    formData.append('designation', editDesignation);
    formData.append('location_id', assignedLocation.location_id);
    formData.append('status', editStatus);

    const res = await updateEmployeeAction(formData);
    if (!res.success) {
      setError(res.error || 'Failed to update employee');
      setLoading(false);
    } else {
      setEmployees(
        employees.map((e) => (e.employee_id === editingEmployee.employee_id ? res.employee! : e))
      );
      setSuccessMsg(`Employee details for ${editName} updated successfully!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      setEditingEmployee(null);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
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

      {/* Top Banner with Site info & Add Worker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel p-5 rounded-2xl">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-safety-500" />
            <h2 className="font-bold text-storm-900 dark:text-white">
              {assignedLocation?.location_name || 'Assigned Site'}
            </h2>
          </div>
          <p className="text-xs text-storm-500 dark:text-storm-400 mt-0.5">
            {assignedLocation?.address} • {employees.length} workers registered
          </p>
        </div>

        <button
          onClick={() => {
            setError(null);
            setIsAddModalOpen(true);
          }}
          disabled={!assignedLocation}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-sm font-semibold shadow-xs transition disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {/* Employees Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/70 dark:bg-matte-850/80 text-storm-600 dark:text-storm-400 text-xs font-semibold border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-6 py-3.5">Employee ID & Name</th>
                <th className="px-6 py-3.5">Designation</th>
                <th className="px-6 py-3.5">Phone Number</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-700 dark:text-storm-300">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-storm-400 dark:text-storm-500 text-sm">
                    No employees registered under this location yet. Click &ldquo;Add Employee&rdquo; to register one.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.employee_id} className="hover:bg-storm-100/50 dark:hover:bg-matte-800/50 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-storm-900 dark:text-white">{emp.name}</div>
                      <span className="text-[11px] font-mono text-safety-600 dark:text-safety-400 font-semibold bg-safety-500/10 border border-safety-500/25 px-1.5 py-0.5 rounded">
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
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => openEditModal(emp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-storm-700 dark:text-storm-200 hover:text-storm-900 dark:hover:text-white hover:bg-storm-100 dark:hover:bg-matte-800 rounded-lg transition border border-storm-200 dark:border-white/10"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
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
                <Users className="w-5 h-5 text-safety-500" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">Add Site Employee</h3>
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
                  className="mt-1 w-full px-3 py-2 text-sm font-mono uppercase bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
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
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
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
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Designation / Role *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Site Engineer, Mason, Welder"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
                />
              </div>

              <div className="p-3 bg-storm-100/80 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08] rounded-xl text-xs text-storm-600 dark:text-storm-300 space-y-1">
                <div>
                  <span className="font-semibold text-storm-800 dark:text-storm-100">Assigned Location:</span>{' '}
                  {assignedLocation?.location_name}
                </div>
                <div className="text-[11px] text-storm-400 dark:text-storm-500">
                  Employee ID will be automatically generated upon creation.
                </div>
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
                  className="inline-flex items-center gap-2 px-5 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-sm font-semibold shadow-xs transition disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Register Worker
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
                <Edit2 className="w-5 h-5 text-safety-500" />
                <h3 className="font-bold text-storm-900 dark:text-white text-base">Edit Employee Details</h3>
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
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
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
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500 font-mono"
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
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-storm-700 dark:text-storm-300 uppercase tracking-wider">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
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
                  className="inline-flex items-center gap-2 px-5 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-sm font-semibold shadow-xs transition disabled:opacity-50"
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
