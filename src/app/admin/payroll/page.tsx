import React from 'react';
import { getAllEmployees, getAttendanceRecords } from '@/lib/db';
import PayrollManagerClient from './PayrollManagerClient';
import { Banknote } from 'lucide-react';

export const revalidate = 0;

export default async function AdminPayrollPage() {
  const [employees, attendanceRecords] = await Promise.all([
    getAllEmployees(),
    getAttendanceRecords(),
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <div className="flex items-center gap-2 text-safety-600 dark:text-safety-400 text-xs font-bold uppercase tracking-wider mb-1">
          <Banknote className="w-4 h-4" />
          <span>Compensation & Attendance Engine</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Automated Salary & Payroll Calculator
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Real-time salary computation factoring in monthly pay, hours worked, full shifts, half days, and auto-calculated leaves based on GPS check-in/out logs.
        </p>
      </div>

      <PayrollManagerClient
        employees={employees}
        attendanceRecords={attendanceRecords}
      />
    </div>
  );
}
