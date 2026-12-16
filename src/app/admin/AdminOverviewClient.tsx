'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  SiteLocation,
  Employee,
  AttendanceRecord,
  SupervisorAttendanceRecord,
} from '@/types';
import { evaluatePunctuality } from '@/lib/attendance-utils';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import KpiCard from '@/components/ui/KpiCard';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  Calendar,
  MapPin,
  Users,
  UserCheck,
  Clock,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Banknote,
  CheckCircle2,
  UserX,
} from 'lucide-react';

interface Props {
  todayDate: string;
  locations: SiteLocation[];
  employees: Employee[];
  supervisorsCount: number;
  attendanceRecords: AttendanceRecord[];
  supervisorAttendance: SupervisorAttendanceRecord[];
}

export default function AdminOverviewClient({
  todayDate,
  locations,
  employees,
  attendanceRecords,
  supervisorAttendance,
}: Props) {
  const [dateScope, setDateScope] = useState(todayDate);
  const [siteScope, setSiteScope] = useState('ALL');

  const locationMap = useMemo(() => {
    const m = new Map<string, SiteLocation>();
    locations.forEach((loc) => m.set(loc.location_id, loc));
    return m;
  }, [locations]);

  const locationByNameMap = useMemo(() => {
    const m = new Map<string, SiteLocation>();
    locations.forEach((loc) => m.set(loc.location_name, loc));
    return m;
  }, [locations]);

  const employeeLocationIdMap = useMemo(() => {
    const m = new Map<string, string>();
    employees.forEach((emp) => m.set(emp.employee_id, emp.location_id));
    return m;
  }, [employees]);

  const getRecordSite = (rec: AttendanceRecord): SiteLocation | undefined => {
    const locId = employeeLocationIdMap.get(rec.employee_id);
    if (locId && locationMap.has(locId)) return locationMap.get(locId);
    if (rec.location_name && locationByNameMap.has(rec.location_name)) {
      return locationByNameMap.get(rec.location_name);
    }
    return undefined;
  };

  const getSupervisorRecordLocationId = (rec: SupervisorAttendanceRecord): string => {
    if (rec.location_name && locationByNameMap.has(rec.location_name)) {
      return locationByNameMap.get(rec.location_name)!.location_id;
    }
    const assigned = locations.find((l) => l.supervisor_id === rec.supervisor_id);
    return assigned?.location_id || '';
  };

  // Scoped active employees ("Scheduled" active roster for scoped site(s))
  const scopedEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (e.status === 'INACTIVE') return false;
      if (siteScope !== 'ALL' && e.location_id !== siteScope) return false;
      return true;
    });
  }, [employees, siteScope]);

  const scopedEmployeeIds = useMemo(
    () => new Set(scopedEmployees.map((e) => e.employee_id)),
    [scopedEmployees]
  );

  // Scoped attendance records for dateScope & siteScope
  const scopedAttendance = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      if (rec.date !== dateScope) return false;
      if (siteScope !== 'ALL') {
        const recSite = getRecordSite(rec);
        const targetSite = locationMap.get(siteScope);
        const matchesId = recSite?.location_id === siteScope;
        const matchesName = Boolean(targetSite && rec.location_name === targetSite.location_name);
        if (!matchesId && !matchesName) return false;
      }
      return true;
    });
  }, [attendanceRecords, dateScope, siteScope, locationMap, employeeLocationIdMap, locationByNameMap]);

  const scopedSupervisorLogs = useMemo(() => {
    return supervisorAttendance.filter((rec) => {
      if (rec.date !== dateScope) return false;
      if (siteScope !== 'ALL') {
        return getSupervisorRecordLocationId(rec) === siteScope;
      }
      return true;
    });
  }, [supervisorAttendance, dateScope, siteScope, locations, locationByNameMap]);

  const attendanceByEmployee = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    scopedAttendance.forEach((r) => {
      const first = map.get(r.employee_id);
      if (!first || first.status === 'ABSENT' || (r.status !== 'ABSENT' && r.check_in < first.check_in)) map.set(r.employee_id, r);
    });
    return map;
  }, [scopedAttendance]);

  const metrics = useMemo(() => {
    const scheduled = scopedEmployees.length;
    let checkedIn = 0;
    let late = 0;
    let missingCheckIn = 0;

    scopedEmployees.forEach((emp) => {
      const rec = attendanceByEmployee.get(emp.employee_id);
      if (!rec || rec.status === 'ABSENT') {
        missingCheckIn += 1;
        return;
      }
      checkedIn += 1;
      const site = getRecordSite(rec) || locationMap.get(emp.location_id);
      const isLate =
        rec.status === 'LATE' ||
        evaluatePunctuality(
          rec.check_in,
          site?.shift_start || '09:00',
          site?.grace_minutes ?? 15
        ) === 'LATE';
      if (isLate) {
        late += 1;
      }
    });

    scopedAttendance.forEach((rec) => {
      if (!scopedEmployeeIds.has(rec.employee_id) && rec.status !== 'ABSENT') {
        checkedIn += 1;
        const site = getRecordSite(rec);
        const isLate =
          rec.status === 'LATE' ||
          evaluatePunctuality(
            rec.check_in,
            site?.shift_start || '09:00',
            site?.grace_minutes ?? 15
          ) === 'LATE';
        if (isLate) late += 1;
      }
    });

    return { scheduled, checkedIn, late, missingCheckIn };
  }, [scopedEmployees, attendanceByEmployee, locationMap, scopedAttendance, scopedEmployeeIds]);

  // "Needs attention" actionable queue using exact same site/date scope
  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      workerName: string;
      workerId: string;
      siteName: string;
      issueType: 'OPEN' | 'LATE' | 'MISSING';
      detail: string;
      href: string;
      actionLabel: string;
    }> = [];

    // 1. Open / Unclosed check-outs
    scopedAttendance.forEach((rec) => {
      if (rec.status !== 'ABSENT' && (!rec.check_out || rec.check_out === '-')) {
        const site = getRecordSite(rec);
        const targetLocId = site?.location_id || siteScope;
        items.push({
          id: `open-${rec.attendance_id}`,
          workerName: rec.name,
          workerId: rec.employee_id,
          siteName: rec.location_name || site?.location_name || 'Assigned site',
          issueType: 'OPEN',
          detail: `Checked in at ${rec.check_in} with no check-out logged`,
          href: `/admin/attendance?date=${encodeURIComponent(dateScope)}&location=${encodeURIComponent(
            targetLocId
          )}&status=OPEN`,
          actionLabel: 'Check out',
        });
      }
    });

    // 2. Late arrivals are based on the first shift of the day.
    attendanceByEmployee.forEach((rec) => {
      const site = getRecordSite(rec);
      const targetLocId = site?.location_id || siteScope;
      const isLate =
        rec.status === 'LATE' ||
        (rec.status !== 'ABSENT' &&
          evaluatePunctuality(
            rec.check_in,
            site?.shift_start || '09:00',
            site?.grace_minutes ?? 15
          ) === 'LATE');

      if (isLate) {
        items.push({
          id: `late-${rec.attendance_id}`,
          workerName: rec.name,
          workerId: rec.employee_id,
          siteName: rec.location_name || site?.location_name || 'Assigned site',
          issueType: 'LATE',
          detail: `Arrived at ${rec.check_in} (shift starts ${site?.shift_start || '09:00'})`,
          href: `/admin/attendance?date=${encodeURIComponent(dateScope)}&location=${encodeURIComponent(
            targetLocId
          )}&status=LATE`,
          actionLabel: 'Review record',
        });
      }
    });

    // 3. Missing check-ins among scoped active workers
    scopedEmployees.forEach((emp) => {
      const rec = attendanceByEmployee.get(emp.employee_id);
      if (!rec || rec.status === 'ABSENT') {
        const site = locationMap.get(emp.location_id);
        items.push({
          id: `missing-${emp.employee_id}`,
          workerName: emp.name,
          workerId: emp.employee_id,
          siteName: emp.location_name || site?.location_name || 'Assigned site',
          issueType: 'MISSING',
          detail: `No check-in recorded for ${dateScope}`,
          href: `/admin/attendance?date=${encodeURIComponent(dateScope)}&location=${encodeURIComponent(
            emp.location_id || siteScope
          )}`,
          actionLabel: 'Review / mark',
        });
      }
    });

    return items;
  }, [scopedAttendance, scopedEmployees, attendanceByEmployee, locationMap, dateScope, siteScope]);

  // Per-site breakdown below the queue
  const siteBreakdown = useMemo(() => {
    const visibleSites =
      siteScope === 'ALL' ? locations : locations.filter((l) => l.location_id === siteScope);

    return visibleSites.map((loc) => {
      const siteWorkers = employees.filter(
        (e) => e.location_id === loc.location_id && e.status !== 'INACTIVE'
      );
      const siteWorkerIds = new Set(siteWorkers.map((w) => w.employee_id));
      const siteLogs = attendanceRecords.filter(
        (r) =>
          r.date === dateScope &&
          (siteWorkerIds.has(r.employee_id) || r.location_name === loc.location_name)
      );

      let checkedIn = 0;
      let late = 0;
      let missing = 0;

      siteWorkers.forEach((emp) => {
        const rec = siteLogs.filter(r => r.employee_id === emp.employee_id && r.status !== 'ABSENT')
          .sort((a, b) => a.check_in.localeCompare(b.check_in))[0];
        if (!rec || rec.status === 'ABSENT') {
          missing += 1;
          return;
        }
        checkedIn += 1;
        if (
          rec.status === 'LATE' ||
          evaluatePunctuality(
            rec.check_in,
            loc.shift_start || '09:00',
            loc.grace_minutes ?? 15
          ) === 'LATE'
        ) {
          late += 1;
        }
      });

      return {
        location: loc,
        scheduled: siteWorkers.length,
        checkedIn,
        late,
        missing,
      };
    });
  }, [locations, employees, attendanceRecords, dateScope, siteScope]);

  const isDefaultScope = dateScope === todayDate && siteScope === 'ALL';

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <PageHeader
        title="Overview"
        description="Scoped site attendance summary, exceptions requiring review, and payroll readiness."
        actions={
          <>
            <Link href="/admin/payroll" className="btn-secondary">
              <Banknote className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <span>Payroll</span>
            </Link>
            <Link href="/admin/attendance" className="btn-primary">
              <CalendarCheck className="w-4 h-4" />
              <span>Manage Attendance</span>
            </Link>
          </>
        }
      />

      {/* Site & Date Scope Controls */}
      <FilterBar
        actions={
          !isDefaultScope ? (
            <button
              type="button"
              onClick={() => {
                setDateScope(todayDate);
                setSiteScope('ALL');
              }}
              className="btn-ghost"
            >
              Reset scope
            </button>
          ) : undefined
        }
      >
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7]" />
          <label
            htmlFor="overview-date"
            className="text-xs font-semibold text-storm-700 dark:text-[#A3AAB7]"
          >
            Date
          </label>
          <input
            id="overview-date"
            type="date"
            value={dateScope}
            onChange={(e) => setDateScope(e.target.value || todayDate)}
            className="control-input text-xs w-40"
          />
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7]" />
          <label
            htmlFor="overview-site"
            className="text-xs font-semibold text-storm-700 dark:text-[#A3AAB7]"
          >
            Site
          </label>
          <select
            id="overview-site"
            value={siteScope}
            onChange={(e) => setSiteScope(e.target.value)}
            className="control-input text-xs min-w-[190px]"
          >
            <option value="ALL">All sites ({locations.length})</option>
            {locations.map((loc) => (
              <option key={loc.location_id} value={loc.location_id}>
                {loc.location_name}
              </option>
            ))}
          </select>
        </div>
      </FilterBar>

      {/* 2. Scoped KPI Cards */}
      <section aria-label="Scoped attendance metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <KpiCard
            label="Scheduled"
            value={metrics.scheduled}
            hint="Active workers assigned to scoped site(s)"
            icon={<Users className="w-4 h-4" />}
            accent="default"
          />
          <KpiCard
            label="Checked in"
            value={metrics.checkedIn}
            hint={`Logged check-ins on ${dateScope}`}
            icon={<UserCheck className="w-4 h-4" />}
            accent="success"
          />
          <KpiCard
            label="Late"
            value={metrics.late}
            hint="Arrivals past site shift grace window"
            icon={<Clock className="w-4 h-4" />}
            accent="warning"
          />
          <KpiCard
            label="Missing check-in"
            value={metrics.missingCheckIn}
            hint="Active assigned workers with no check-in"
            icon={<UserX className="w-4 h-4" />}
            accent="danger"
          />
        </div>
      </section>

      {/* 3. Needs Attention Queue directly below metrics */}
      <section
        aria-labelledby="needs-attention-heading"
        className="glass-panel rounded-2xl overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-storm-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-brand-700 dark:text-brand-400 shrink-0" />
            <div>
              <h2
                id="needs-attention-heading"
                className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]"
              >
                Needs attention
              </h2>
              <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                Actionable late arrivals, missing check-outs, and missing check-ins for {dateScope}.
              </p>
            </div>
          </div>

          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-storm-100 dark:bg-[#22262C] border border-storm-200 dark:border-white/10 text-storm-800 dark:text-[#F4F5F7] w-fit">
            {attentionItems.length} item{attentionItems.length === 1 ? '' : 's'}
          </span>
        </div>

        {attentionItems.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-storm-900 dark:text-[#F4F5F7]">
              No exceptions in this scope
            </p>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              All scheduled workers have clean attendance records for {dateScope}.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-storm-200 dark:divide-white/[0.06]">
            {attentionItems.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-storm-50 dark:hover:bg-white/[0.02] transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-storm-900 dark:text-[#F4F5F7]">
                      {item.workerName}
                    </span>
                    <span className="text-xs font-mono text-storm-500 dark:text-[#A3AAB7]">
                      {item.workerId}
                    </span>
                    <StatusBadge status={item.issueType} />
                  </div>
                  <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                    <span className="font-medium text-storm-800 dark:text-[#F4F5F7]">
                      {item.siteName}
                    </span>{' '}
                    • {item.detail}
                  </p>
                </div>

                <Link
                  href={item.href}
                  className="btn-secondary min-h-[40px] px-3.5 py-2 text-xs shrink-0"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Site Breakdown & Supervisor Check-ins below queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 glass-panel rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                Site breakdown
              </h2>
              <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                Workforce turnout across sites for {dateScope}
              </p>
            </div>
            <Link
              href="/admin/locations"
              className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline flex items-center gap-1"
            >
              Manage sites
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            {siteBreakdown.length === 0 ? (
              <div className="py-10 text-center text-sm text-storm-600 dark:text-[#A3AAB7]">
                No sites configured yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
                  <tr>
                    <th className="px-5 py-3">Site</th>
                    <th className="px-4 py-3">Shift</th>
                    <th className="px-4 py-3 text-right">Scheduled</th>
                    <th className="px-4 py-3 text-right">Checked in</th>
                    <th className="px-4 py-3 text-right">Late</th>
                    <th className="px-5 py-3 text-right">Missing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
                  {siteBreakdown.map(({ location, scheduled, checkedIn, late, missing }) => (
                    <tr
                      key={location.location_id}
                      className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-storm-900 dark:text-[#F4F5F7]">
                          {location.location_name}
                        </div>
                        <div className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                          {location.supervisor_name || 'Unassigned'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono text-storm-700 dark:text-[#C5CBD6] whitespace-nowrap">
                        {location.shift_start || '09:00'} – {location.shift_end || '18:00'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold">{scheduled}</td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        {checkedIn}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-amber-700 dark:text-amber-300">
                        {late}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-red-700 dark:text-red-300">
                        {missing}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="glass-panel rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                Supervisor logs
              </h2>
              <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                On-site check-ins for {dateScope}
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-brand-500/12 text-brand-800 dark:text-brand-300 border border-brand-500/30">
              {scopedSupervisorLogs.length} logged
            </span>
          </div>

          <div className="p-4 flex-1">
            {scopedSupervisorLogs.length === 0 ? (
              <div className="py-8 text-center text-storm-600 dark:text-[#A3AAB7] text-xs">
                No supervisor check-ins logged for {dateScope}.
              </div>
            ) : (
              <div className="space-y-3">
                {scopedSupervisorLogs.map((sup) => (
                  <div
                    key={sup.attendance_id}
                    className="p-3 bg-storm-50 dark:bg-[#1C1D20] rounded-xl border border-storm-200 dark:border-white/[0.08] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-storm-900 dark:text-[#F4F5F7] truncate">
                        {sup.name}
                      </div>
                      <div className="text-storm-600 dark:text-[#A3AAB7] truncate">
                        {sup.location_name || 'Assigned site'}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-storm-600 dark:text-[#A3AAB7]">
                        In: {sup.check_in} • Out:{' '}
                        {sup.check_out && sup.check_out !== '-' ? sup.check_out : 'Active'}
                      </div>
                    </div>
                    <StatusBadge
                      status={sup.check_out && sup.check_out !== '-' ? 'COMPLETED' : 'CHECKED_IN'}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 border-t border-storm-200 dark:border-white/[0.08] bg-storm-50/70 dark:bg-white/[0.02]">
            <Link
              href={`/admin/attendance?tab=SUPERVISOR&date=${encodeURIComponent(dateScope)}`}
              className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline flex items-center justify-center gap-1"
            >
              View all supervisor attendance
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
