import React from 'react';
import Link from 'next/link';
import {
  getAllLocations,
  getAllUsers,
  getAllEmployees,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
} from '@/lib/db';
import {
  MapPin,
  Users,
  UserCheck,
  CalendarCheck,
  ArrowUpRight,
  PlusCircle,
  FileSpreadsheet,
  Clock,
  Navigation,
  Banknote,
  Calculator,
} from 'lucide-react';

export const revalidate = 0;

export default async function AdminDashboardPage() {
  const today = new Date().toISOString().split('T')[0];

  const [locations, users, employees, todayAttendance, todaySupervisorAttendance] =
    await Promise.all([
      getAllLocations(),
      getAllUsers(),
      getAllEmployees(),
      getAttendanceRecords(today),
      getSupervisorAttendanceRecords(today),
    ]);

  const supervisors = users.filter((u) => u.role === 'SUPERVISOR');
  const presentEmployeesCount = todayAttendance.length;

  return (
    <div className="space-y-7">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
            Admin Overview
          </h1>
          <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
            Real-time site operations, geofenced attendance tracking, and automated payroll control.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/payroll"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition"
          >
            <Banknote className="w-4 h-4" />
            Calculate Salary
          </Link>
          <Link
            href="/admin/locations"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/80 dark:bg-matte-850/90 hover:bg-storm-100 dark:hover:bg-matte-800 text-storm-800 dark:text-storm-200 rounded-xl text-xs sm:text-sm font-semibold border border-storm-200 dark:border-white/10 backdrop-blur-md shadow-2xs transition"
          >
            <PlusCircle className="w-4 h-4 text-safety-500" />
            Add Location
          </Link>
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/80 dark:bg-matte-850/90 hover:bg-storm-100 dark:hover:bg-matte-800 text-storm-800 dark:text-storm-200 rounded-xl text-xs sm:text-sm font-semibold border border-storm-200 dark:border-white/10 backdrop-blur-md shadow-2xs transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-safety-500" />
            Download Reports
          </Link>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Total Locations */}
        <div className="glass-panel p-5 rounded-2xl relative overflow-hidden transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Total Sites
            </span>
            <div className="w-9 h-9 rounded-xl bg-safety-500/12 border border-safety-500/25 text-safety-500 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-storm-900 dark:text-white">{locations.length}</span>
            <Link
              href="/admin/locations"
              className="text-xs text-safety-600 dark:text-safety-400 font-semibold hover:underline flex items-center gap-0.5"
            >
              Manage <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-storm-500 dark:text-storm-400">All registered work locations</p>
        </div>

        {/* Total Supervisors */}
        <div className="glass-panel p-5 rounded-2xl relative overflow-hidden transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Supervisors
            </span>
            <div className="w-9 h-9 rounded-xl bg-storm-100 dark:bg-matte-800 border border-storm-200 dark:border-white/10 text-storm-700 dark:text-storm-200 flex items-center justify-center">
              <UserCheck className="w-4 h-4 text-safety-500" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-storm-900 dark:text-white">{supervisors.length}</span>
            <Link
              href="/admin/supervisors"
              className="text-xs text-safety-600 dark:text-safety-400 font-semibold hover:underline flex items-center gap-0.5"
            >
              Manage <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-storm-500 dark:text-storm-400">Site leaders with login access</p>
        </div>

        {/* Total Employees */}
        <div className="glass-panel p-5 rounded-2xl relative overflow-hidden transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Total Employees
            </span>
            <div className="w-9 h-9 rounded-xl bg-storm-100 dark:bg-matte-800 border border-storm-200 dark:border-white/10 text-storm-700 dark:text-storm-200 flex items-center justify-center">
              <Users className="w-4 h-4 text-safety-500" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-storm-900 dark:text-white">{employees.length}</span>
            <Link
              href="/admin/employees"
              className="text-xs text-safety-600 dark:text-safety-400 font-semibold hover:underline flex items-center gap-0.5"
            >
              Directory <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-storm-500 dark:text-storm-400">Field staff across all sites</p>
        </div>

        {/* Today's Attendance Count */}
        <div className="glass-panel p-5 rounded-2xl relative overflow-hidden transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Today&apos;s Present
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-storm-900 dark:text-white">{presentEmployeesCount}</span>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 rounded-full">
              {employees.length > 0
                ? `${Math.round((presentEmployeesCount / employees.length) * 100)}% turnout`
                : '0%'}
            </span>
          </div>
          <p className="mt-1 text-xs text-storm-500 dark:text-storm-400">Verified via GPS geofencing</p>
        </div>
      </div>

      {/* Salary & Payroll Engine Feature Spotlight Card */}
      <div className="bg-matte-900 dark:bg-matte-900/90 backdrop-blur-md rounded-3xl p-6 sm:p-8 text-white border border-storm-700/60 dark:border-white/10 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-safety-500" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-safety-500/15 text-safety-400 border border-safety-500/30">
              <Calculator className="w-3.5 h-3.5" />
              Automated Payroll Engine
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              Calculate Monthly Salaries from Verified Attendance
            </h2>
            <p className="text-xs sm:text-sm text-storm-300 leading-relaxed">
              Auto-computes <span className="font-semibold text-white">Monthly Pay</span>, <span className="font-semibold text-white">Hours Worked</span> (from check-in/out timestamps), <span className="font-semibold text-white">Half Days</span> (4-7h), and <span className="font-semibold text-white">Leaves Taken</span> (standard 26-day base) with exportable CSV slips.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/admin/payroll"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-safety-500 hover:bg-safety-600 text-white font-bold text-sm shadow-md transition"
            >
              <Banknote className="w-4 h-4" />
              Open Payroll Calculator
            </Link>
          </div>
        </div>
      </div>

      {/* Two Column Section: Recent Employee Attendance & Supervisor Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main: Recent Employee Attendance */}
        <div className="lg:col-span-2 glass-panel rounded-2xl overflow-hidden transition-colors">
          <div className="p-5 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="font-bold text-storm-900 dark:text-white text-base">Recent Employee Attendance</h2>
              <p className="text-xs text-storm-500 dark:text-storm-400">Today ({today}) GPS-verified check-ins</p>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-safety-600 dark:text-safety-400 hover:underline flex items-center gap-1"
            >
              View Full Report <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            {todayAttendance.length === 0 ? (
              <div className="py-12 text-center text-storm-400 dark:text-storm-500 text-sm">
                No employee attendance recorded today yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-storm-100/70 dark:bg-matte-850/80 text-storm-600 dark:text-storm-400 text-xs font-semibold border-b border-storm-200 dark:border-white/[0.08]">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Check-In</th>
                    <th className="px-5 py-3">Check-Out</th>
                    <th className="px-5 py-3">GPS Coordinates</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-700 dark:text-storm-300">
                  {todayAttendance.map((rec) => (
                    <tr key={rec.attendance_id} className="hover:bg-storm-100/50 dark:hover:bg-matte-800/50 transition">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-storm-900 dark:text-white">{rec.name}</div>
                        <div className="text-[11px] text-storm-500 dark:text-storm-400 font-mono">
                          {rec.employee_id} {rec.location_name ? `• ${rec.location_name}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-mono text-xs text-storm-800 dark:text-storm-200">
                          <Clock className="w-3.5 h-3.5 text-safety-500" />
                          {rec.check_in}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs text-storm-600 dark:text-storm-300">
                        {rec.check_out || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-storm-600 dark:text-storm-400 font-mono">
                        <div className="flex items-center gap-1">
                          <Navigation className="w-3 h-3 text-storm-400" />
                          {rec.latitude.toFixed(4)}, {rec.longitude.toFixed(4)}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Sidebar: Supervisor Attendance */}
        <div className="glass-panel rounded-2xl overflow-hidden flex flex-col transition-colors">
          <div className="p-5 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="font-bold text-storm-900 dark:text-white text-base">Supervisor Attendance</h2>
              <p className="text-xs text-storm-500 dark:text-storm-400">On-site attendance records</p>
            </div>
            <span className="text-xs font-bold text-safety-600 dark:text-safety-400 bg-safety-500/12 px-2.5 py-0.5 rounded-full border border-safety-500/25">
              {todaySupervisorAttendance.length} Active
            </span>
          </div>

          <div className="p-4 flex-1">
            {todaySupervisorAttendance.length === 0 ? (
              <div className="py-8 text-center text-storm-400 dark:text-storm-500 text-xs">
                No supervisors have marked check-in today.
              </div>
            ) : (
              <div className="space-y-3">
                {todaySupervisorAttendance.map((sup) => (
                  <div
                    key={sup.attendance_id}
                    className="p-3 bg-storm-100/70 dark:bg-matte-850/80 rounded-xl border border-storm-200 dark:border-white/[0.08] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-storm-900 dark:text-white block">{sup.name}</span>
                      <span className="text-[11px] text-storm-500 dark:text-storm-400 font-mono">
                        {sup.location_name || 'Assigned Site'}
                      </span>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-storm-500 dark:text-storm-400 font-mono">
                        <span>In: {sup.check_in}</span>
                        <span>Out: {sup.check_out || 'Active'}</span>
                      </div>
                    </div>
                    <span className="px-2 py-1 bg-safety-500/12 text-safety-600 dark:text-safety-400 rounded-md font-bold text-[10px] border border-safety-500/25">
                      VERIFIED
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 border-t border-storm-200 dark:border-white/[0.08] bg-storm-100/50 dark:bg-matte-850/40">
            <Link
              href="/admin/supervisors"
              className="text-xs font-semibold text-safety-600 dark:text-safety-400 hover:underline flex items-center justify-center gap-1"
            >
              Manage Supervisors & Locations <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
