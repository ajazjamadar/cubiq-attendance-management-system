'use client';

import { saveWithLocation } from '@/lib/gps';

import { isActiveSite } from '@/lib/sites';
import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Employee,
  User,
  SiteLocation,
  AttendanceRecord,
  SupervisorAttendanceRecord,
  AttendanceStatus,
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
} from '@/types';
import {
  adminCreateAttendanceAction,
  adminUpdateAttendanceAction,
  adminDeleteAttendanceAction,
} from '@/app/actions/attendance';
import { calculateHoursWorked } from '@/lib/attendance-utils';
import {
  evaluateAttendanceOvertime,
  formatMinutesAsHHMM,
  AttendanceOvertimeBreakdown,
} from '@/lib/overtime-engine';
import { getDefaultMonthlyPay } from '@/lib/payroll';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import StatusBadge from '@/components/ui/StatusBadge';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import CheckoutButton from '@/components/CheckoutButton';
import { isOpenShift, type Shift } from '@/lib/shifts';
import { getDateInTimeZone, getTimeInTimeZone } from '@/lib/date-utils';
import MonthlyAttendanceSheet from '@/components/MonthlyAttendanceSheet';
import OvertimeReviewQueue from '@/components/OvertimeReviewQueue';
import {
  Plus,
  Edit2,
  Trash2,
  Clock,
  Calendar,
  Users,
  UserCheck,
  Search,
  X,
  Loader2,
  Download,
  ChevronLeft,
  ChevronRight,
  TableProperties,
  ClipboardCheck,
  Eye,
  AlertTriangle,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  supervisors: Pick<User, 'user_id' | 'name' | 'username'>[];
  locations: SiteLocation[];
  initialEmployeeAttendance: AttendanceRecord[];
  initialSupervisorAttendance: SupervisorAttendanceRecord[];
  initialPolicies: OvertimePolicy[];
  initialHolidays: HolidayRecord[];
  initialOvertimeRequests: OvertimeRequest[];
  initialDate?: string;
  initialLocation?: string;
  initialStatus?: string;
  initialTab?: 'EMPLOYEE' | 'SUPERVISOR';
  initialView?: 'LOGS' | 'MONTHLY_SHEET' | 'OT_REVIEW';
}

const PAGE_SIZE = 12;

export default function AdminAttendanceClient({
  employees,
  supervisors,
  locations,
  initialEmployeeAttendance,
  initialSupervisorAttendance,
  initialPolicies,
  initialHolidays,
  initialOvertimeRequests,
  initialDate = '',
  initialLocation = 'ALL',
  initialStatus = 'ALL',
  initialTab = 'EMPLOYEE',
  initialView = 'LOGS',
}: Props) {
  const [empRecords, setEmpRecords] = useState<AttendanceRecord[]>(initialEmployeeAttendance);
  const [supRecords, setSupRecords] = useState<SupervisorAttendanceRecord[]>(
    initialSupervisorAttendance
  );
  useEffect(() => setEmpRecords(initialEmployeeAttendance), [initialEmployeeAttendance]);
  useEffect(() => setSupRecords(initialSupervisorAttendance), [initialSupervisorAttendance]);
  const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>(
    initialOvertimeRequests
  );

  const [viewMode, setViewMode] = useState<'LOGS' | 'MONTHLY_SHEET' | 'OT_REVIEW'>(initialView);
  const [activeTab, setActiveTab] = useState<'EMPLOYEE' | 'SUPERVISOR'>(initialTab);
  const [inspectOt, setInspectOt] = useState<{
    record: AttendanceRecord;
    evalResult: AttendanceOvertimeBreakdown;
  } | null>(null);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState(initialDate);
  const [locationFilter, setLocationFilter] = useState(initialLocation);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [savedId, setSavedId] = useState<string>();

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Add Attendance Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [targetType, setTargetType] = useState<'EMPLOYEE' | 'SUPERVISOR'>('EMPLOYEE');
  const [targetId, setTargetId] = useState(employees[0]?.employee_id || '');
  const activeSites = useMemo(() => locations.filter(isActiveSite), [locations]);
  const eligibleEmployees = useMemo(() => {
    const ids = new Set(activeSites.map(site => site.location_id));
    return employees.filter(e => ids.has(e.location_id));
  }, [employees, activeSites]);
  const [locationId, setLocationId] = useState(activeSites[0]?.location_id || '');
  const [date, setDate] = useState(() => getDateInTimeZone());
  const [checkIn, setCheckIn] = useState('09:00');
  const [checkOut, setCheckOut] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('PRESENT');
  const [notes, setNotes] = useState('');

  // Edit Attendance Modal State
  const [editingItem, setEditingItem] = useState<{
    type: 'EMPLOYEE' | 'SUPERVISOR';
    attendanceId: string;
    name: string;
    date: string;
    checkIn: string;
    checkOut: string;
    status?: AttendanceStatus;
    notes?: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, dateFilter, locationFilter, statusFilter]);

  const empLocMap = useMemo(() => {
    const m = new Map<string, string>();
    employees.forEach((e) => m.set(e.employee_id, e.location_id));
    return m;
  }, [employees]);

  const locNameByIdMap = useMemo(() => {
    const m = new Map<string, string>();
    locations.forEach((l) => m.set(l.location_id, l.location_name));
    return m;
  }, [locations]);

  const employeeByIdMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.employee_id, e));
    return m;
  }, [employees]);

  const locationByIdMap = useMemo(() => {
    const m = new Map<string, SiteLocation>();
    locations.forEach((l) => m.set(l.location_id, l));
    return m;
  }, [locations]);

  const otRequestMap = useMemo(() => {
    const m = new Map<string, OvertimeRequest>();
    overtimeRequests.forEach((r) => {
      if (r.attendance_id) m.set(`ATT:${r.attendance_id}`, r);
      m.set(`ED:${r.employee_id}_${r.work_date}`, r);
    });
    return m;
  }, [overtimeRequests]);

  const pendingOtCount = useMemo(
    () =>
      overtimeRequests.filter(
        (r) => r.status === 'PENDING' || r.status === 'NEEDS_CORRECTION'
      ).length,
    [overtimeRequests]
  );

  const evaluateRowOt = (rec: AttendanceRecord): AttendanceOvertimeBreakdown | null => {
    const emp = employeeByIdMap.get(rec.employee_id);
    if (!emp) return null;
    const loc = locationByIdMap.get(emp.location_id);
    const shifts = empRecords
      .filter(r => r.employee_id === rec.employee_id && r.date === rec.date && r.status !== 'ABSENT')
      .sort((a, b) => a.check_in.localeCompare(b.check_in));
    if (shifts.length && rec !== shifts[shifts.length - 1]) return null;
    const req =
      otRequestMap.get(`ATT:${rec.attendance_id}`) ||
      otRequestMap.get(`ED:${rec.employee_id}_${rec.date}`);
    return evaluateAttendanceOvertime({
      record: shifts[0] || rec, shifts,
      overtimeRequest: req,
      employee: emp,
      location: loc,
      policies: initialPolicies,
      holidays: initialHolidays,
      employeeMonthlyPay: emp.monthly_pay ?? getDefaultMonthlyPay(emp.designation),
    });
  };

  const filteredEmp = useMemo(() => {
    return [...empRecords].sort((a,b) => b.date.localeCompare(a.date) || b.check_in.localeCompare(a.check_in)).filter((r) => {
      if (dateFilter && r.date !== dateFilter) return false;
      if (locationFilter !== 'ALL') {
        const mappedLocId = empLocMap.get(r.employee_id);
        const targetLocName = locNameByIdMap.get(locationFilter);
        if (r.location_name ? r.location_name !== targetLocName : mappedLocId !== locationFilter) {
          return false;
        }
      }
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'OPEN') {
          if (!isOpenShift(r)) return false;
        } else if (r.status !== statusFilter) {
          return false;
        }
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        r.employee_id.toLowerCase().includes(q) ||
        (r.location_name && r.location_name.toLowerCase().includes(q))
      );
    });
  }, [empRecords, search, dateFilter, locationFilter, statusFilter, empLocMap, locNameByIdMap]);

  const filteredSup = useMemo(() => {
    return [...supRecords].sort((a,b) => b.date.localeCompare(a.date) || b.check_in.localeCompare(a.check_in)).filter((r) => {
      if (dateFilter && r.date !== dateFilter) return false;
      if (locationFilter !== 'ALL') {
        const targetLocName = locNameByIdMap.get(locationFilter);
        const assignedLoc = locations.find((l) => l.supervisor_id === r.supervisor_id);
        if (r.location_name ? r.location_name !== targetLocName : assignedLoc?.location_id !== locationFilter) {
          return false;
        }
      }
      if (statusFilter === 'OPEN' && !isOpenShift(r)) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        r.supervisor_id.toLowerCase().includes(q) ||
        (r.location_name && r.location_name.toLowerCase().includes(q))
      );
    });
  }, [supRecords, search, dateFilter, locationFilter, statusFilter, locNameByIdMap, locations]);

  function checkout(record: Shift) {
    const site = locations.find(loc => loc.location_name === record.location_name);
    return (
      <div className="mt-2">
        <CheckoutButton record={record} timezone={site?.timezone} locationId={site?.location_id}
          onComplete={time => {
            if ('employee_id' in record) {
              setEmpRecords(prev => prev.map(r => r.attendance_id === record.attendance_id ? { ...r, check_out: time, status: r.status === 'CHECKED_IN' ? 'PRESENT' : r.status } : r));
            } else {
              setSupRecords(prev => prev.map(r => r.attendance_id === record.attendance_id ? { ...r, check_out: time } : r));
            }
            setFeedback({ type: 'success', msg: record.name + ' checked out at ' + time });
          }} />
      </div>
    );
  }

  const activeList = activeTab === 'EMPLOYEE' ? filteredEmp : filteredSup;
  const totalPages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedStart = (currentPage - 1) * PAGE_SIZE;

  // A backdated check-in can land beyond the first page of the sorted log.
  useEffect(() => {
    if (!savedId) return;
    const index = activeList.findIndex(record => record.attendance_id === savedId);
    if (index < 0) return;
    const targetPage = Math.floor(index / PAGE_SIZE) + 1;
    if (targetPage !== currentPage) {
      setPage(targetPage);
      return;
    }
    document.getElementById('shift-' + savedId)?.scrollIntoView({ block: 'center' });
    setSavedId(undefined);
  }, [savedId, activeList, currentPage]);

  const paginatedEmp =
    activeTab === 'EMPLOYEE' ? filteredEmp.slice(paginatedStart, paginatedStart + PAGE_SIZE) : [];
  const paginatedSup =
    activeTab === 'SUPERVISOR'
      ? filteredSup.slice(paginatedStart, paginatedStart + PAGE_SIZE)
      : [];

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(dateFilter) ||
    locationFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setDateFilter('');
    setLocationFilter('ALL');
    setStatusFilter('ALL');
  };

  const openAddModal = (type: 'EMPLOYEE' | 'SUPERVISOR') => {
    setTargetType(type);
    const worker = eligibleEmployees.find(e => e.location_id === locationFilter) || eligibleEmployees[0];
    setTargetId(type === 'EMPLOYEE' ? worker?.employee_id || '' : supervisors[0]?.user_id || '');
    const defaultLoc = activeSites.find(site => site.location_id === (type === 'EMPLOYEE' ? worker?.location_id : locationFilter)) || activeSites[0];
    setLocationId(defaultLoc?.location_id || '');
    const today = getDateInTimeZone(defaultLoc?.timezone);
    setDate(dateFilter || today);
    setCheckIn(dateFilter && dateFilter !== today ? defaultLoc?.shift_start || '09:00' : getTimeInTimeZone(defaultLoc?.timezone));
    setCheckOut('');
    setStatus('PRESENT');
    setNotes('');
    setModalError(null);
    setIsAddOpen(true);
  };

  const handleExportCsv = () => {
    let csv = '';
    const dateSlug = dateFilter || 'all';

    if (activeTab === 'EMPLOYEE') {
      const headers = [
        'Attendance ID',
        'Employee ID',
        'Worker Name',
        'Site',
        'Date',
        'Check-In',
        'Check-Out',
        'Hours Worked',
        'Suggested OT',
        'Payable OT',
        'OT Status',
        'Status',
        'Notes',
      ];
      const rows = filteredEmp.map((r) => {
        const hrs = calculateHoursWorked(r.check_in, r.check_out);
        const ot = evaluateRowOt(r);
        return [
          r.attendance_id,
          r.employee_id,
          `"${r.name.replace(/"/g, '""')}"`,
          `"${(r.location_name || '').replace(/"/g, '""')}"`,
          r.date,
          r.check_in,
          r.check_out || '-',
          `"${hrs.formatted}"`,
          ot ? formatMinutesAsHHMM(ot.suggestedRoundedMinutes) : '00:00',
          ot ? formatMinutesAsHHMM(ot.payableMinutes) : '00:00',
          ot ? ot.reviewStatus : 'NONE',
          r.status,
          `"${(r.notes || '').replace(/"/g, '""')}"`,
        ].join(',');
      });
      csv = [headers.join(','), ...rows].join('\n');
    } else {
      const headers = [
        'Attendance ID',
        'Supervisor ID',
        'Supervisor Name',
        'Site',
        'Date',
        'Check-In',
        'Check-Out',
        'Hours Worked',
        'Notes',
      ];
      const rows = filteredSup.map((r) => {
        const hrs = calculateHoursWorked(r.check_in, r.check_out);
        return [
          r.attendance_id,
          r.supervisor_id,
          `"${r.name.replace(/"/g, '""')}"`,
          `"${(r.location_name || '').replace(/"/g, '""')}"`,
          r.date,
          r.check_in,
          r.check_out || '-',
          `"${hrs.formatted}"`,
          `"${(r.notes || '').replace(/"/g, '""')}"`,
        ].join(',');
      });
      csv = [headers.join(','), ...rows].join('\n');
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cubiq_${activeTab.toLowerCase()}_attendance_${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setModalError(null);

    const res = await saveWithLocation(position => adminCreateAttendanceAction({
      position,
      targetType,
      targetId,
      locationId,
      date,
      checkIn,
      checkOut: checkOut.trim() || '-',
      status: targetType === 'EMPLOYEE' ? status : undefined,
      notes,
    }));

    if (!res.success) {
      setModalError(res.error || 'Failed to add attendance.');
      setLoading(false);
      return;
    }

    if (res.employeeRecord) {
      setEmpRecords([res.employeeRecord, ...empRecords]);
    }
    if (res.supervisorRecord) {
      setSupRecords([res.supervisorRecord, ...supRecords]);
    }

    setViewMode('LOGS');
    setActiveTab(targetType);
    setSavedId(res.employeeRecord?.attendance_id ?? res.supervisorRecord?.attendance_id);
    setDateFilter(date);
    setLocationFilter(locationId);
    setSearch('');
    setStatusFilter('ALL');
    setPage(1);
    setFeedback({ type: 'success', msg: 'Attendance record saved.' });
    setTimeout(() => setFeedback(null), 4000);
    setIsAddOpen(false);
    setLoading(false);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    setLoading(true);
    setModalError(null);

    const res = await saveWithLocation(position => adminUpdateAttendanceAction({
      position,
      targetType: editingItem.type,
      attendanceId: editingItem.attendanceId,
      date: editingItem.date,
      checkIn: editingItem.checkIn,
      checkOut: editingItem.checkOut.trim() || '-',
      status: editingItem.status,
      notes: editingItem.notes,
    }));

    if (!res.success) {
      setModalError(res.error || 'Failed to update attendance.');
      setLoading(false);
      return;
    }

    if (editingItem.type === 'EMPLOYEE') {
      setEmpRecords(
        empRecords.map((r) =>
          r.attendance_id === editingItem.attendanceId
            ? {
                ...r,
                date: editingItem.date,
                check_in:
                  editingItem.checkIn.length === 5 ? `${editingItem.checkIn}:00` : editingItem.checkIn,
                check_out:
                  editingItem.checkOut && editingItem.checkOut !== '-'
                    ? editingItem.checkOut.length === 5
                      ? `${editingItem.checkOut}:00`
                      : editingItem.checkOut
                    : '-',
                status: editingItem.status || r.status,
                notes: editingItem.notes,
              }
            : r
        )
      );
    } else {
      setSupRecords(
        supRecords.map((r) =>
          r.attendance_id === editingItem.attendanceId
            ? {
                ...r,
                date: editingItem.date,
                check_in:
                  editingItem.checkIn.length === 5 ? `${editingItem.checkIn}:00` : editingItem.checkIn,
                check_out:
                  editingItem.checkOut && editingItem.checkOut !== '-'
                    ? editingItem.checkOut.length === 5
                      ? `${editingItem.checkOut}:00`
                      : editingItem.checkOut
                    : '-',
                notes: editingItem.notes,
              }
            : r
        )
      );
    }

    setFeedback({ type: 'success', msg: 'Attendance record updated.' });
    setTimeout(() => setFeedback(null), 4000);
    setEditingItem(null);
    setLoading(false);
  };

  const handleDelete = async (
    type: 'EMPLOYEE' | 'SUPERVISOR',
    attendanceId: string,
    name: string
  ) => {
    if (!window.confirm(`Delete attendance record ${attendanceId} for ${name}?`)) return;
    const res = await adminDeleteAttendanceAction(type, attendanceId);
    if (!res.success) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to delete record.' });
      return;
    }
    if (type === 'EMPLOYEE') {
      setEmpRecords(empRecords.filter((r) => r.attendance_id !== attendanceId));
    } else {
      setSupRecords(supRecords.filter((r) => r.attendance_id !== attendanceId));
    }
    setFeedback({ type: 'success', msg: `Deleted attendance record ${attendanceId}.` });
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* 1. Page Header & Primary Action */}
      <PageHeader
        title="Attendance"
        description="Check out workers and supervisors, review overtime or update the monthly sheet."
        actions={
          <>
            <button
              type="button"
              onClick={() => setViewMode('LOGS')}
              className={viewMode === 'LOGS' ? 'btn-primary' : 'btn-secondary'}
            >
              <Clock className="w-4 h-4" />
              <span>Daily Logs</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('OT_REVIEW')}
              className={viewMode === 'OT_REVIEW' ? 'btn-primary' : 'btn-secondary'}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Overtime review</span>
              {pendingOtCount > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-brand-400 text-[#111315]">
                  {pendingOtCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MONTHLY_SHEET')}
              className={viewMode === 'MONTHLY_SHEET' ? 'btn-primary' : 'btn-secondary'}
            >
              <TableProperties className="w-4 h-4" />
              <span>Monthly sheet</span>
            </button>
            <Link href="/admin/reports" className="btn-secondary">
              <Download className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <span>Attendance export</span>
            </Link>
            <button
              type="button"
              disabled={!activeSites.length || !(activeTab === 'EMPLOYEE' ? eligibleEmployees : supervisors).length}
              onClick={() => openAddModal(activeTab)}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Add Attendance</span>
            </button>
            {viewMode === 'LOGS' && (
              <button type="button" className="btn-secondary" aria-pressed={statusFilter === 'OPEN'}
                onClick={() => {
                  setStatusFilter(statusFilter === 'OPEN' ? 'ALL' : 'OPEN');
                  document.getElementById('attendance-log')?.scrollIntoView({ block: 'start' });
                }}>
                <Clock size={16} /> {statusFilter === 'OPEN' ? 'Show all shifts' : 'Awaiting check-out'}
              </button>
            )}
          </>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {viewMode === 'MONTHLY_SHEET' ? (
        <MonthlyAttendanceSheet
          employees={employees}
          locations={locations}
          allRecords={empRecords}
          onRecordsUpdated={(updated) => setEmpRecords(updated)}
        />
      ) : viewMode === 'OT_REVIEW' ? (
        <OvertimeReviewQueue
          employees={employees}
          locations={locations}
          attendanceRecords={empRecords}
          policies={initialPolicies}
          holidays={initialHolidays}
          initialRequests={overtimeRequests}
          onRequestsChanged={(next) => setOvertimeRequests(next)}
        />
      ) : (
        <>

      {/* 2. Filters & Export Bar */}
      <FilterBar
        actions={
          <>
            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="btn-ghost">
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={activeList.length === 0}
              className="btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </>
        }
      >
        {/* Role Tab Toggle */}
        <div
          role="tablist"
          aria-label="Attendance record type"
          className="inline-flex items-center gap-1 bg-storm-100 dark:bg-[#1C1D20] p-1 rounded-xl border border-storm-200 dark:border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'EMPLOYEE'}
            onClick={() => setActiveTab('EMPLOYEE')}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'EMPLOYEE'
                ? 'bg-white dark:bg-[#22262C] text-brand-800 dark:text-brand-300 shadow-xs'
                : 'text-storm-600 dark:text-[#A3AAB7] hover:text-storm-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Workers ({empRecords.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SUPERVISOR'}
            onClick={() => setActiveTab('SUPERVISOR')}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'SUPERVISOR'
                ? 'bg-white dark:bg-[#22262C] text-brand-800 dark:text-brand-300 shadow-xs'
                : 'text-storm-600 dark:text-[#A3AAB7] hover:text-storm-900 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Supervisors ({supRecords.length})</span>
          </button>
        </div>

        {/* Date Filter */}
        <div className="flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7] shrink-0" />
          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="control-input text-xs w-40"
          />
        </div>

        {/* Site Filter */}
        <select
          aria-label="Filter by site"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="control-input text-xs min-w-[160px]"
        >
          <option value="ALL">All sites ({locations.length})</option>
          {locations.map((loc) => (
            <option key={loc.location_id} value={loc.location_id}>
              {loc.location_name}
            </option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="control-input text-xs min-w-[150px]"
        >
          <option value="ALL">All statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="HALF_DAY">Half day</option>
          <option value="CHECKED_IN">Checked in</option>
          <option value="OPEN">Open shift (no check-out)</option>
          <option value="ABSENT">Absent</option>
        </select>

        {/* Worker Search */}
        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
          <input
            type="text"
            aria-label="Search worker or site"
            placeholder="Search worker name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="control-input w-full pl-10 pr-8 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-500 hover:text-storm-900 dark:hover:text-white p-1"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </FilterBar>

      {/* 3. Attendance Table */}
      <div id="attendance-log" className="glass-panel rounded-2xl overflow-hidden scroll-mt-24">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">{activeTab === 'EMPLOYEE' ? 'Worker' : 'Supervisor'}</th>
                <th className="px-4 py-3.5">Site</th>
                <th className="px-4 py-3.5">Check-in</th>
                <th className="px-4 py-3.5">Check-out</th>
                <th className="px-4 py-3.5">Hours</th>
                {activeTab === 'EMPLOYEE' && <th className="px-4 py-3.5">Overtime</th>}
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {activeTab === 'EMPLOYEE' ? (
                paginatedEmp.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                      No attendance records match the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedEmp.map((rec) => {
                    const hrs = calculateHoursWorked(rec.check_in, rec.check_out);
                    const hasOpenCheckout = isOpenShift(rec);
                    const otEval = evaluateRowOt(rec);
                    const displayOtMins = otEval
                      ? otEval.payableMinutes || otEval.suggestedRoundedMinutes
                      : 0;
                    return (
                      <tr
                        key={rec.attendance_id}
                        id={'shift-' + rec.attendance_id}
                        className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                      >
                        <td className="px-5 py-4">
                          <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                            {rec.name}
                          </div>
                          <div className="text-xs text-storm-600 dark:text-[#A3AAB7] font-mono mt-0.5">
                            {rec.employee_id} • {rec.date}
                          </div>
                          {hasOpenCheckout && checkout(rec)}
                          {rec.notes && (
                            <div className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                              {rec.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs font-medium text-storm-700 dark:text-[#C5CBD6]">
                          {rec.location_name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs font-mono font-semibold text-storm-900 dark:text-[#F4F5F7]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                            {rec.check_in}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-700 dark:text-[#C5CBD6]">
                          {hasOpenCheckout ? 'Pending' : rec.check_out}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-800 dark:text-[#F4F5F7]">
                          {hrs.formatted}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          {otEval ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectOt({ record: rec, evalResult: otEval })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-storm-200 dark:border-white/15 text-xs font-mono font-semibold hover:bg-storm-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                                title="Inspect overtime calculation breakdown"
                              >
                                <Eye className="w-3 h-3 text-brand-700 dark:text-brand-400" />
                                <span>{formatMinutesAsHHMM(displayOtMins)}</span>
                              </button>
                              {otEval.flags.length > 0 && (
                                <AlertTriangle
                                  className="w-3.5 h-3.5 text-amber-500"
                                  aria-label={otEval.flags.join(', ')}
                                />
                              )}
                              {otEval.reviewStatus !== 'NONE' && (
                                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-storm-100 dark:bg-white/[0.06] text-storm-700 dark:text-[#C5CBD6]">
                                  {otEval.reviewStatus.replace(/_/g, ' ')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-storm-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <StatusBadge
                            status={hasOpenCheckout ? 'OPEN' : rec.status === 'CHECKED_IN' ? 'PRESENT' : rec.status}
                          />
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setEditingItem({
                                  type: 'EMPLOYEE',
                                  attendanceId: rec.attendance_id,
                                  name: rec.name,
                                  date: rec.date,
                                  checkIn: rec.check_in,
                                  checkOut: rec.check_out || '-',
                                  status: rec.status,
                                  notes: rec.notes || '',
                                });
                              }}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border border-storm-300 dark:border-white/15 hover:bg-storm-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete('EMPLOYEE', rec.attendance_id, rec.name)}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-500/35 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 transition cursor-pointer"
                              aria-label={`Delete record for ${rec.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )
              ) : paginatedSup.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    No supervisor attendance records match the current filters.
                  </td>
                </tr>
              ) : (
                paginatedSup.map((rec) => {
                  const hrs = calculateHoursWorked(rec.check_in, rec.check_out);
                  const hasOpenCheckout = isOpenShift(rec);
                  return (
                    <tr
                      key={rec.attendance_id}
                        id={'shift-' + rec.attendance_id}
                      className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="px-5 py-4">
                        <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                          {rec.name}
                        </div>
                        <div className="text-xs text-storm-600 dark:text-[#A3AAB7] font-mono mt-0.5">
                          {rec.supervisor_id} • {rec.date}
                        </div>
                          {hasOpenCheckout && checkout(rec)}
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-storm-700 dark:text-[#C5CBD6]">
                        {rec.location_name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono font-semibold text-storm-900 dark:text-[#F4F5F7]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                          {rec.check_in}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-700 dark:text-[#C5CBD6]">
                        {hasOpenCheckout ? 'Pending' : rec.check_out}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-800 dark:text-[#F4F5F7]">
                        {hrs.formatted}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <StatusBadge status={hasOpenCheckout ? 'OPEN' : 'VERIFIED'} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setEditingItem({
                                type: 'SUPERVISOR',
                                attendanceId: rec.attendance_id,
                                name: rec.name,
                                date: rec.date,
                                checkIn: rec.check_in,
                                checkOut: rec.check_out || '-',
                                notes: rec.notes || '',
                              });
                            }}
                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border border-storm-300 dark:border-white/15 hover:bg-storm-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete('SUPERVISOR', rec.attendance_id, rec.name)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-500/35 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 transition cursor-pointer"
                            aria-label={`Delete record for ${rec.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
          Showing{' '}
          <strong className="text-storm-900 dark:text-[#F4F5F7]">
            {activeList.length === 0 ? 0 : paginatedStart + 1}
          </strong>
          –
          <strong className="text-storm-900 dark:text-[#F4F5F7]">
            {Math.min(paginatedStart + PAGE_SIZE, activeList.length)}
          </strong>{' '}
          of <strong className="text-storm-900 dark:text-[#F4F5F7]">{activeList.length}</strong> records
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <span className="text-xs font-mono font-semibold text-storm-700 dark:text-[#F4F5F7] px-2">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
        </>
      )}

      {/* Modal: Add Custom Attendance */}
      {isAddOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                Add {targetType === 'EMPLOYEE' ? 'Worker' : 'Supervisor'} Attendance
              </h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              {modalError && <FeedbackBanner type="error" message={modalError} />}

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  {targetType === 'EMPLOYEE' ? 'Worker' : 'Supervisor'} *
                </label>
                <select
                  required
                  value={targetId}
                  onChange={(e) => {
                    setTargetId(e.target.value);
                    const siteId = targetType === 'EMPLOYEE' && empLocMap.get(e.target.value);
                    if (siteId) setLocationId(siteId);
                  }}
                  className="control-input w-full"
                >
                  {targetType === 'EMPLOYEE'
                    ? eligibleEmployees.map((emp) => (
                        <option key={emp.employee_id} value={emp.employee_id}>
                          {emp.name} ({emp.employee_id})
                        </option>
                      ))
                    : supervisors.map((sup) => (
                        <option key={sup.user_id} value={sup.user_id}>
                          {sup.name} ({sup.username})
                        </option>
                      ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Work Site *
                </label>
                <select
                  required
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="control-input w-full"
                >
                  {activeSites.map((loc) => (
                    <option key={loc.location_id} value={loc.location_id}>
                      {loc.location_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Check-in *
                  </label>
                  <input
                    type="time"
                    step="1"
                    required
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Check-out
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={checkOut === '-' ? '' : checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                  <p className="text-xs mt-1 text-[var(--muted)]">Leave blank to keep the shift open.</p>
                </div>
              </div>

              {targetType === 'EMPLOYEE' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                    className="control-input w-full"
                  >
                    <option value="PRESENT">Present</option>
                    <option value="LATE">Late</option>
                    <option value="HALF_DAY">Half day</option>
                    <option value="CHECKED_IN">Checked in</option>
                    <option value="ABSENT">Absent</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="Optional correction reason or shift note"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="control-input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Attendance</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Attendance Timing */}
      {editingItem && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                Review Timing: {editingItem.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {modalError && <FeedbackBanner type="error" message={modalError} />}

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={editingItem.date}
                  onChange={(e) => setEditingItem({ ...editingItem, date: e.target.value })}
                  className="control-input w-full font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Check-in *
                  </label>
                  <input
                    type="time"
                    step="1"
                    required
                    value={editingItem.checkIn}
                    onChange={(e) => setEditingItem({ ...editingItem, checkIn: e.target.value })}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Check-out
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={editingItem.checkOut === '-' ? '' : editingItem.checkOut}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, checkOut: e.target.value || '-' })
                    }
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
              </div>

              {editingItem.type === 'EMPLOYEE' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Status
                  </label>
                  <select
                    value={editingItem.status || 'PRESENT'}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, status: e.target.value as AttendanceStatus })
                    }
                    className="control-input w-full"
                  >
                    <option value="PRESENT">Present</option>
                    <option value="LATE">Late</option>
                    <option value="HALF_DAY">Half day</option>
                    <option value="CHECKED_IN">Checked in</option>
                    <option value="ABSENT">Absent</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="Optional correction note"
                  value={editingItem.notes || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                  className="control-input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Inspect Overtime Breakdown */}
      {inspectOt && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div>
                <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                  Overtime Breakdown: {inspectOt.record.name}
                </h2>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7] font-mono mt-0.5">
                  {inspectOt.evalResult.workDate} • {inspectOt.evalResult.dayType} •{' '}
                  {inspectOt.evalResult.policyName || 'Default Rule'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectOt(null)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-white/[0.04] border border-storm-200 dark:border-white/[0.08]">
                <span className="text-storm-600 dark:text-[#A3AAB7] block">Punches</span>
                <span className="font-mono font-bold text-storm-900 dark:text-[#F4F5F7] mt-0.5 block">
                  {inspectOt.evalResult.checkIn} → {inspectOt.evalResult.checkOut || '-'}
                  {inspectOt.evalResult.isOvernight ? ' (Overnight)' : ''}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-white/[0.04] border border-storm-200 dark:border-white/[0.08]">
                <span className="text-storm-600 dark:text-[#A3AAB7] block">Assigned Shift Window</span>
                <span className="font-mono font-bold text-storm-900 dark:text-[#F4F5F7] mt-0.5 block">
                  {inspectOt.evalResult.shiftWindowLabel}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-white/[0.04] border border-storm-200 dark:border-white/[0.08]">
                <span className="text-storm-600 dark:text-[#A3AAB7] block">Gross / Unpaid Break</span>
                <span className="font-mono font-bold text-storm-900 dark:text-[#F4F5F7] mt-0.5 block">
                  {formatMinutesAsHHMM(inspectOt.evalResult.grossWorkedMinutes)} /{' '}
                  {inspectOt.evalResult.unpaidBreakMinutes}m
                </span>
              </div>
              <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-white/[0.04] border border-storm-200 dark:border-white/[0.08]">
                <span className="text-storm-600 dark:text-[#A3AAB7] block">Net Worked Duration</span>
                <span className="font-mono font-bold text-storm-900 dark:text-[#F4F5F7] mt-0.5 block">
                  {formatMinutesAsHHMM(inspectOt.evalResult.netWorkedMinutes)} (
                  {inspectOt.evalResult.netWorkedMinutes}m)
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-storm-200 dark:border-white/[0.08] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-storm-600 dark:text-[#A3AAB7]">Suggested OT (Raw / Rounded)</span>
                <span className="font-mono font-bold">
                  {formatMinutesAsHHMM(inspectOt.evalResult.suggestedRawMinutes)} /{' '}
                  {formatMinutesAsHHMM(inspectOt.evalResult.suggestedRoundedMinutes)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-storm-600 dark:text-[#A3AAB7]">Requested / Approved</span>
                <span className="font-mono font-bold">
                  {formatMinutesAsHHMM(inspectOt.evalResult.requestedMinutes)} /{' '}
                  {formatMinutesAsHHMM(inspectOt.evalResult.approvedMinutes)}
                </span>
              </div>
              <div className="flex justify-between border-t border-storm-200 dark:border-white/[0.06] pt-2">
                <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                  Payable OT &amp; Amount
                </span>
                <span className="font-mono font-bold text-brand-700 dark:text-brand-400">
                  {formatMinutesAsHHMM(inspectOt.evalResult.payableMinutes)} @{' '}
                  {inspectOt.evalResult.appliedHourlyRateInr !== null
                    ? `₹${inspectOt.evalResult.appliedHourlyRateInr}/hr = ₹${inspectOt.evalResult.payableAmountInr.toFixed(2)}`
                    : 'Rate Unconfigured'}
                </span>
              </div>
              <div className="text-[11px] text-storm-600 dark:text-[#A3AAB7] pt-1">
                <strong>Rule:</strong> {inspectOt.evalResult.ruleApplied}
                <br />
                <strong>Attribution:</strong> {inspectOt.evalResult.attributionRule}
              </div>
              {inspectOt.evalResult.dayTypePrecedenceNote && (
                <div className="text-[11px] text-amber-700 dark:text-amber-300">
                  {inspectOt.evalResult.dayTypePrecedenceNote}
                </div>
              )}
              {inspectOt.evalResult.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {inspectOt.evalResult.flags.map((f) => (
                    <span
                      key={f}
                      className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold uppercase"
                    >
                      {f.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {pendingOtCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setInspectOt(null);
                    setViewMode('OT_REVIEW');
                  }}
                  className="btn-secondary text-xs"
                >
                  Open OT Review Queue
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectOt(null)}
                className="btn-primary text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
