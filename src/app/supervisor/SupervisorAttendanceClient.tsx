'use client';

import React, { useState, useEffect, useMemo } from 'react';
import CheckoutButton from '@/components/CheckoutButton';
import { isOpenShift, latestShift } from '@/lib/shifts';
import { getDateInTimeZone } from '@/lib/date-utils';
import dynamic from 'next/dynamic';
import {
  AuthSession,
  SiteLocation,
  Employee,
  AttendanceRecord,
  SupervisorAttendanceRecord,
  OvertimeRequest,
} from '@/types';
import { calculateDistanceInMeters } from '@/lib/geo';
import { evaluatePunctuality } from '@/lib/attendance-utils';
import {
  markEmployeeCheckInAction,
  markSupervisorCheckInAction,
} from '@/app/actions/attendance';
import { submitOvertimeRequestAction } from '@/app/actions/overtime';
import { formatMinutesAsHHMM } from '@/lib/overtime-engine';
import { isAdminOrHigher } from '@/lib/roles';
import PageHeader from '@/components/ui/PageHeader';
import KpiCard from '@/components/ui/KpiCard';
import FilterBar from '@/components/ui/FilterBar';
import StatusBadge from '@/components/ui/StatusBadge';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import {
  MapPin,
  Users,
  CalendarCheck,
  Clock,
  CheckCircle2,
  UserCheck,
  Loader2,
  RefreshCw,
  LocateFixed,
  WifiOff,
  Search,
  X,
  UserX,
  Map as MapIcon,
} from 'lucide-react';

const MapPicker = dynamic(() => import('@/components/MapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-56 w-full bg-storm-100 dark:bg-[#1C1D20] animate-pulse rounded-xl flex items-center justify-center text-xs text-storm-500">
      Loading site map...
    </div>
  ),
});

interface Props {
  session: AuthSession;
  location: SiteLocation | null;
  allLocations: SiteLocation[];
  initialEmployees: Employee[];
  todayAttendance: AttendanceRecord[];
  todaySupervisorAttendance: SupervisorAttendanceRecord[];
  initialOtRequests: OvertimeRequest[];
}

export default function SupervisorAttendanceClient({
  session,
  location: activeLocation,
  allLocations,
  initialEmployees,
  todayAttendance: initialTodayAttendance,
  todaySupervisorAttendance: initialSupervisorAttendance,
  initialOtRequests,
}: Props) {
  const [currentLocation, setCurrentLocation] = useState<SiteLocation | null>(activeLocation);
  const [todayAttendance, setTodayAttendance] = useState(initialTodayAttendance);
  const [supervisorAttendance, setSupervisorAttendance] = useState(initialSupervisorAttendance);
  useEffect(() => setTodayAttendance(initialTodayAttendance), [initialTodayAttendance]);
  useEffect(() => setSupervisorAttendance(initialSupervisorAttendance), [initialSupervisorAttendance]);
  const [otRequests, setOtRequests] = useState<OvertimeRequest[]>(initialOtRequests);
  const [otModalOpen, setOtModalOpen] = useState(false);
  const [otEmployeeId, setOtEmployeeId] = useState(initialEmployees[0]?.employee_id || '');
  const [otWorkDate, setOtWorkDate] = useState(() => getDateInTimeZone(activeLocation?.timezone));
  const [otIntervalStart, setOtIntervalStart] = useState('18:00');
  const [otIntervalEnd, setOtIntervalEnd] = useState('20:00');
  const [otIsOvernight, setOtIsOvernight] = useState(false);
  const [otReason, setOtReason] = useState('');
  const [otError, setOtError] = useState<string | null>(null);
  const [otSubmitting, setOtSubmitting] = useState(false);

  // GPS state
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);

  // Actions & feedback
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    details?: string;
  } | null>(null);

  // Controls
  const [isOnline, setIsOnline] = useState(true);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<'ALL' | 'PRESENT' | 'PENDING' | 'OPEN'>('ALL');
  const [useCustomTime, setUseCustomTime] = useState(false);
  const [customTime, setCustomTime] = useState('09:00');
  const [adminBypassGeofence, setAdminBypassGeofence] = useState(false);

  const getGpsPosition = async (): Promise<{ lat: number; lng: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser.'));
        return;
      }
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: parseFloat(pos.coords.latitude.toFixed(6)),
            lng: parseFloat(pos.coords.longitude.toFixed(6)),
          };
          setUserCoords(coords);
          setGpsLoading(false);
          resolve(coords);
        },
        (err) => {
          setGpsLoading(false);
          reject(err);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  };

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    getGpsPosition().catch(() => {});
  }, []);

  const distanceToSite =
    userCoords && currentLocation
      ? calculateDistanceInMeters(
          userCoords.lat,
          userCoords.lng,
          currentLocation.latitude,
          currentLocation.longitude
        )
      : null;

  const isWithinGeofence =
    distanceToSite !== null && currentLocation
      ? distanceToSite <= currentLocation.radius
      : false;

  const handleSimulateAtSite = () => {
    if (!currentLocation) return;
    setUserCoords({
      lat: currentLocation.latitude,
      lng: currentLocation.longitude,
    });
    setFeedback({
      type: 'success',
      message: 'Location set to site coordinates for testing.',
      details: `Distance: 0m (Allowed radius: ${currentLocation.radius}m)`,
    });
  };

  // Supervisor self clock in/out
  const today = getDateInTimeZone(currentLocation?.timezone, currentTime ?? new Date());
  const mySupervisorRecord = latestShift(supervisorAttendance.filter(
    s => s.supervisor_id === session.user_id && s.date === today
  ));
  const myOpenShift = mySupervisorRecord && isOpenShift(mySupervisorRecord) ? mySupervisorRecord : undefined;
  const shiftsByEmployee = useMemo(() => {
    const shifts = new Map<string, AttendanceRecord[]>();
    for (const rec of todayAttendance) {
      if (rec.date !== today || rec.status === 'ABSENT') continue;
      if (!shifts.has(rec.employee_id)) shifts.set(rec.employee_id, []);
      shifts.get(rec.employee_id)!.push(rec);
    }
    shifts.forEach(list => list.sort((a, b) => a.check_in.localeCompare(b.check_in)));
    return shifts;
  }, [todayAttendance, today]);

  const handleSupervisorCheckIn = async () => {
    if (!currentLocation) {
      setFeedback({ type: 'error', message: 'No site location selected.' });
      return;
    }

    setActionLoading('supervisor-in');
    setFeedback(null);

    try {
      let coords = userCoords;
      if (!coords && !(isAdminOrHigher(session.role) && adminBypassGeofence)) {
        coords = await getGpsPosition();
      }

      const res = await markSupervisorCheckInAction({
        supervisorId: session.user_id,
        supervisorName: session.name,
        locationId: currentLocation.location_id,
        latitude: coords?.lat ?? currentLocation.latitude,
        longitude: coords?.lng ?? currentLocation.longitude,
        customTime: useCustomTime ? customTime : undefined,
        bypassGeofence: isAdminOrHigher(session.role) && adminBypassGeofence,
      });

      if (!res.success) {
        setFeedback({
          type: 'error',
          message: res.message || 'You are not within your assigned work location.',
          details: res.details,
        });
      } else {
        setSupervisorAttendance(prev => [res.record!, ...prev.filter(r => r.attendance_id !== res.record!.attendance_id)]);
        setFeedback({ type: 'success', message: res.message });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to acquire GPS location.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setActionLoading(null);
    }
  };

  const handleEmployeeCheckIn = async (employee: Employee) => {
    if (!currentLocation) return;
    setActionLoading(employee.employee_id);
    setFeedback(null);

    try {
      let coords = userCoords;
      if (!coords && !(isAdminOrHigher(session.role) && adminBypassGeofence)) {
        coords = await getGpsPosition();
      }

      const res = await markEmployeeCheckInAction({
        employeeId: employee.employee_id,
        employeeName: employee.name,
        locationId: currentLocation.location_id,
        latitude: coords?.lat ?? currentLocation.latitude,
        longitude: coords?.lng ?? currentLocation.longitude,
        customTime: useCustomTime ? customTime : undefined,
        bypassGeofence: isAdminOrHigher(session.role) && adminBypassGeofence,
      });

      if (!res.success) {
        setFeedback({
          type: 'error',
          message: res.message,
          details: res.details,
        });
      } else {
        setTodayAttendance(prev => [res.record!, ...prev.filter(r => r.attendance_id !== res.record!.attendance_id)]);
        setEmployeeStatusFilter('ALL');
        setFeedback({
          type: 'success',
          message: `${employee.name}: ${res.message}`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to acquire GPS location.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setActionLoading(null);
    }
  };

  const siteEmployees = useMemo(() => {
    const base = currentLocation
      ? initialEmployees.filter((emp) => emp.location_id === currentLocation.location_id)
      : initialEmployees;
    return base.filter((e) => e.status !== 'INACTIVE');
  }, [currentLocation, initialEmployees]);

  const rosterSummary = useMemo(() => {
    let checkedIn = 0, late = 0, open = 0;
    for (const emp of siteEmployees) {
      const records = shiftsByEmployee.get(emp.employee_id);
      if (!records?.length) continue;
      checkedIn++;
      const first = records[0];
      if (first.status === 'LATE' || evaluatePunctuality(first.check_in, currentLocation?.shift_start, currentLocation?.grace_minutes) === 'LATE') late++;
      if (records.some(isOpenShift)) open++;
    }
    return { scheduled: siteEmployees.length, checkedIn, open, late, missing: siteEmployees.length - checkedIn };
  }, [siteEmployees, shiftsByEmployee, currentLocation]);

  const filteredEmployees = useMemo(() => {
    return siteEmployees.filter((emp) => {
      const records = shiftsByEmployee.get(emp.employee_id);
      if (employeeStatusFilter === 'OPEN' && !records?.some(isOpenShift)) return false;
      if (employeeStatusFilter === 'PRESENT' && !records) return false;
      if (employeeStatusFilter === 'PENDING' && records) return false;

      if (!employeeSearch.trim()) return true;
      const q = employeeSearch.toLowerCase();
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.phone.toLowerCase().includes(q) ||
        emp.employee_id.toLowerCase().includes(q)
      );
    });
  }, [siteEmployees, shiftsByEmployee, employeeStatusFilter, employeeSearch]);

  return (
    <div className="space-y-6">
      {/* Page Title & Prominent Self Clock Action First */}
      <PageHeader
        title="Supervisor Home"
        description={
          currentTime
            ? `Shift date: ${currentTime.toLocaleDateString([], {
                timeZone: currentLocation?.timezone || 'Asia/Kolkata', weekday: 'short',
                month: 'short',
                day: 'numeric',
              })} • ${currentTime.toLocaleTimeString([], {
                timeZone: currentLocation?.timezone || 'Asia/Kolkata', hour: '2-digit',
                minute: '2-digit',
              })}`
            : 'Manage your site shift attendance and verify worker check-ins.'
        }
        actions={
          <>
            {allLocations.length > 1 && (
              <select
                aria-label="Select site location"
                value={currentLocation?.location_id || ''}
                onChange={(e) => {
                  const found = allLocations.find((l) => l.location_id === e.target.value);
                  if (found) setCurrentLocation(found);
                }}
                className="control-input text-xs font-semibold min-w-[180px]"
              >
                {allLocations.map((loc) => (
                  <option key={loc.location_id} value={loc.location_id}>
                    {loc.location_name}
                  </option>
                ))}
              </select>
            )}

            {currentLocation && !myOpenShift && (
              <button
                type="button"
                onClick={handleSupervisorCheckIn}
                disabled={actionLoading === 'supervisor-in'}
                className="btn-primary"
              >
                {actionLoading === 'supervisor-in' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CalendarCheck className="w-4 h-4" />
                )}
                <span>{mySupervisorRecord ? 'Check in again' : 'Mark my check-in'}</span>
              </button>
            )}

            {myOpenShift && (
              <CheckoutButton record={myOpenShift} timezone={currentLocation?.timezone} onComplete={time => {
                setSupervisorAttendance(prev => prev.map(r => r.attendance_id === myOpenShift.attendance_id ? { ...r, check_out: time } : r));
                setFeedback({ type: 'success', message: 'You checked out at ' + time });
              }} />
            )}

            {currentLocation && initialEmployees.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOtEmployeeId(siteEmployees[0]?.employee_id || initialEmployees[0]?.employee_id || '');
                  setOtError(null);
                  setOtModalOpen(true);
                }}
                className="btn-secondary"
              >
                <Clock className="w-4 h-4 text-brand-700 dark:text-brand-400" />
                <span>Submit OT / Correction</span>
              </button>
            )}

            {mySupervisorRecord && !myOpenShift && (
              <StatusBadge status="COMPLETED" label="My shift completed" />
            )}
          </>
        }
      />

      {!isOnline && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Device is offline. Reconnect before submitting attendance check-ins.</span>
          </div>
          <StatusBadge status="PENDING" label="Offline" />
        </div>
      )}

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          details={feedback.details}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 1. Current Site and Shift (+ My Clock Status) */}
      <section aria-labelledby="current-site-heading" className="glass-panel rounded-2xl p-5 space-y-4">
        {currentLocation ? (
          <>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin className="w-5 h-5 text-brand-700 dark:text-brand-400 shrink-0" />
                  <h2 id="current-site-heading" className="text-lg font-bold text-storm-900 dark:text-[#F4F5F7]">
                    {currentLocation.location_name}
                  </h2>
                  <StatusBadge
                    status={isWithinGeofence ? 'VERIFIED' : userCoords ? 'LATE' : 'PENDING'}
                    label={
                      userCoords
                        ? isWithinGeofence
                          ? `Inside boundary (${distanceToSite}m)`
                          : `Outside boundary (${distanceToSite}m / ${currentLocation.radius}m)`
                        : 'Acquiring GPS'
                    }
                  />
                </div>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  {currentLocation.address}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-storm-700 dark:text-[#C5CBD6] font-mono pt-1">
                  <span>
                    Shift: <strong>{currentLocation.shift_start || '09:00'} – {currentLocation.shift_end || '18:00'}</strong>
                  </span>
                  <span>Grace: {currentLocation.grace_minutes ?? 15}m</span>
                  <span>Radius: {currentLocation.radius}m</span>
                  {mySupervisorRecord && (
                    <span>
                      Your log: In {mySupervisorRecord.check_in}
                      {mySupervisorRecord.check_out && mySupervisorRecord.check_out !== '-'
                        ? ` / Out ${mySupervisorRecord.check_out}`
                        : ''}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => getGpsPosition().catch(() => {})}
                  disabled={gpsLoading}
                  className="btn-secondary min-h-[40px] px-3 py-2 text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh GPS</span>
                </button>
                {process.env.NODE_ENV === 'development' && <button
                  type="button"
                  onClick={handleSimulateAtSite}
                  className="btn-secondary min-h-[40px] px-3 py-2 text-xs"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                  <span>Simulate at site</span>
                </button>}
                <button
                  type="button"
                  onClick={() => setShowMap((v) => !v)}
                  className="btn-ghost min-h-[40px] text-xs"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>{showMap ? 'Hide map' : 'View map'}</span>
                </button>
              </div>
            </div>

            {showMap && (
              <div className="pt-2">
                <MapPicker
                  initialLat={currentLocation.latitude}
                  initialLng={currentLocation.longitude}
                  radiusMeters={currentLocation.radius}
                  locationName={currentLocation.location_name}
                  userLocation={userCoords}
                  className="h-56 w-full rounded-xl border border-storm-200 dark:border-white/10"
                />
              </div>
            )}
          </>
        ) : (
          <div className="p-4 text-sm text-storm-700 dark:text-[#C5CBD6]">
            No work site is currently assigned to your account. Contact an administrator to assign your site.
          </div>
        )}
      </section>

      {/* 2. Today's Roster Status */}
      <section aria-labelledby="roster-status-heading" className="space-y-3">
        <h2 id="roster-status-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
          Today&apos;s roster status
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Scheduled"
            value={rosterSummary.scheduled}
            hint="Active crew at this site"
            icon={<Users className="w-4 h-4" />}
          />
          <KpiCard
            label="Checked in"
            value={rosterSummary.checkedIn}
            hint="Marked on site today"
            icon={<UserCheck className="w-4 h-4" />}
            accent="success"
          />
          <KpiCard
            label="Late"
            value={rosterSummary.late}
            hint="Past shift start + grace"
            icon={<Clock className="w-4 h-4" />}
            accent="warning"
          />
          <KpiCard
            label="Missing check-in"
            value={rosterSummary.missing}
            hint="Pending check-in today"
            icon={<UserX className="w-4 h-4" />}
            accent="danger"
          />
        </div>
      </section>

      {/* 4. Recent Check-Ins & Full Worker Roster */}
      <section aria-labelledby="recent-checkins-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="recent-checkins-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
            Recent check-ins &amp; worker roster
          </h2>
          <span className="text-xs font-semibold text-storm-600 dark:text-[#A3AAB7]">
            {rosterSummary.checkedIn} of {rosterSummary.scheduled} checked in
          </span>
        </div>

        <FilterBar
          actions={
            <div className="flex flex-wrap items-center gap-1 bg-storm-100 dark:bg-[#1C1D20] p-1 rounded-xl border border-storm-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setEmployeeStatusFilter('ALL')}
                className={`min-h-[36px] px-3 py-1 text-xs rounded-lg font-semibold transition cursor-pointer ${
                  employeeStatusFilter === 'ALL'
                    ? 'bg-white dark:bg-[#22262C] text-storm-900 dark:text-[#F4F5F7] shadow-xs'
                    : 'text-storm-600 dark:text-[#A3AAB7]'
                }`}
              >
                All ({siteEmployees.length})
              </button>
              <button type="button" onClick={() => setEmployeeStatusFilter('OPEN')}
                className={`min-h-[36px] px-3 py-1 text-xs rounded-lg font-semibold ${employeeStatusFilter === 'OPEN' ? 'bg-white dark:bg-[#22262C]' : ''}`}>
                Open shifts ({rosterSummary.open})
              </button>
              <button
                type="button"
                onClick={() => setEmployeeStatusFilter('PRESENT')}
                className={`min-h-[36px] px-3 py-1 text-xs rounded-lg font-semibold transition cursor-pointer ${
                  employeeStatusFilter === 'PRESENT'
                    ? 'bg-white dark:bg-[#22262C] text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-storm-600 dark:text-[#A3AAB7]'
                }`}
              >
                Checked in ({rosterSummary.checkedIn})
              </button>
              <button
                type="button"
                onClick={() => setEmployeeStatusFilter('PENDING')}
                className={`min-h-[36px] px-3 py-1 text-xs rounded-lg font-semibold transition cursor-pointer ${
                  employeeStatusFilter === 'PENDING'
                    ? 'bg-white dark:bg-[#22262C] text-brand-800 dark:text-brand-300 shadow-xs'
                    : 'text-storm-600 dark:text-[#A3AAB7]'
                }`}
              >
                Missing ({rosterSummary.missing})
              </button>
            </div>
          }
        >
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
            <input
              type="text"
              aria-label="Search site workers"
              placeholder="Search worker name or ID..."
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              className="control-input w-full pl-10 pr-8 text-xs"
            />
            {employeeSearch && (
              <button
                type="button"
                onClick={() => setEmployeeSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-500 hover:text-storm-900 dark:hover:text-white p-1"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-storm-800 dark:text-[#F4F5F7] bg-white dark:bg-[#1C1D20] border border-storm-300 dark:border-white/15 cursor-pointer">
            <input
              type="checkbox"
              checked={useCustomTime}
              onChange={(e) => setUseCustomTime(e.target.checked)}
              className="accent-brand-700"
            />
            <span>Custom check-in time</span>
          </label>

          {useCustomTime && (
            <input
              type="time"
              step="1"
              aria-label="Custom attendance timestamp"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="control-input text-xs font-mono"
            />
          )}

          {isAdminOrHigher(session.role) && (
            <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-brand-800 dark:text-brand-300 bg-brand-500/10 border border-brand-500/30 cursor-pointer">
              <input
                type="checkbox"
                checked={adminBypassGeofence}
                onChange={(e) => setAdminBypassGeofence(e.target.checked)}
                className="accent-brand-700"
              />
              <span>Admin GPS override</span>
            </label>
          )}
        </FilterBar>

        <ul className="glass-panel rounded-2xl divide-y divide-storm-200 dark:divide-white/10">
          {!filteredEmployees.length && <li className="p-5 text-sm">No workers match these filters.</li>}
          {filteredEmployees.map(emp => {
            const shifts = shiftsByEmployee.get(emp.employee_id) ?? [];
            const current = latestShift(shifts);
            return (
              <li key={emp.employee_id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <div className="flex-1 min-w-[155px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{emp.name}</p>
                    {shifts[0]?.status === 'LATE' && <StatusBadge status="LATE" />}
                  </div>
                  <p className="text-xs text-[var(--muted)]">{emp.designation} · {emp.employee_id} · {emp.phone}</p>
                </div>
                <div className="text-sm tabular-nums">
                  {!shifts.length && <StatusBadge status="MISSING" />}
                  {shifts.map(shift => (
                    <p key={shift.attendance_id}>In {shift.check_in} · {isOpenShift(shift) ? 'Open shift' : 'Out ' + shift.check_out}</p>
                  ))}
                </div>
                {current && isOpenShift(current) ? (
                  <CheckoutButton record={current} timezone={currentLocation?.timezone} locationId={currentLocation?.location_id}
                    bypassGeofence={isAdminOrHigher(session.role) && adminBypassGeofence}
                    onComplete={time => {
                      setTodayAttendance(prev => prev.map(r => r.attendance_id === current.attendance_id ? { ...r, check_out: time } : r));
                      setFeedback({ type: 'success', message: emp.name + ' checked out at ' + time });
                    }} />
                ) : (
                  <button type="button" onClick={() => handleEmployeeCheckIn(emp)} disabled={!!actionLoading || !isOnline}
                    className="btn-secondary text-xs">
                    {actionLoading === emp.employee_id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    {current ? 'Check in again' : 'Check in'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 5. Assigned Site Overtime Requests */}
      <section aria-labelledby="site-ot-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="site-ot-heading" className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
              Site overtime requests
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              Manual overtime submissions and corrections scoped strictly to {currentLocation?.location_name || 'this site'}.
            </p>
          </div>
          {currentLocation && siteEmployees.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOtEmployeeId(siteEmployees[0]?.employee_id || '');
                setOtError(null);
                setOtModalOpen(true);
              }}
              className="btn-secondary text-xs"
            >
              <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
              <span>Request Overtime</span>
            </button>
          )}
        </div>

        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
                <tr>
                  <th className="px-5 py-3">Worker</th>
                  <th className="px-4 py-3">Work Date</th>
                  <th className="px-4 py-3">Window / Requested</th>
                  <th className="px-4 py-3">Payable</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Reason / Reviewer Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
                {otRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-xs text-storm-600 dark:text-[#A3AAB7]">
                      No overtime requests recorded for this site yet.
                    </td>
                  </tr>
                ) : (
                  otRequests.map((req) => (
                    <tr key={req.request_id}>
                      <td className="px-5 py-3">
                        <div className="font-bold">{req.employee_name}</div>
                        <div className="text-[11px] font-mono text-storm-600 dark:text-[#A3AAB7]">
                          {req.employee_id}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{req.work_date}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {req.interval_start && req.interval_end
                          ? `${req.interval_start.slice(0, 5)}–${req.interval_end.slice(0, 5)} (${formatMinutesAsHHMM(req.requested_minutes)})`
                          : formatMinutesAsHHMM(req.requested_minutes)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                        {formatMinutesAsHHMM(req.payable_minutes)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={
                            req.status === 'APPROVED'
                              ? 'PRESENT'
                              : req.status === 'PARTIAL'
                              ? 'HALF_DAY'
                              : req.status === 'REJECTED'
                              ? 'ABSENT'
                              : 'PENDING'
                          }
                          label={req.status.replace(/_/g, ' ')}
                        />
                      </td>
                      <td className="px-5 py-3 text-xs text-storm-600 dark:text-[#A3AAB7]">
                        <div>{req.reason}</div>
                        {req.reviewer_notes && (
                          <div className="text-[11px] text-brand-700 dark:text-brand-400 mt-0.5">
                            Reviewer: {req.reviewer_notes}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Modal: Submit Manual OT / Correction */}
      {otModalOpen && currentLocation && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div>
                <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
                  Submit Overtime / Correction
                </h2>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Site: {currentLocation.location_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOtModalOpen(false)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setOtSubmitting(true);
                setOtError(null);
                const matchingAtt = todayAttendance.find(
                  (a) => a.employee_id === otEmployeeId && a.date === otWorkDate
                );
                const res = await submitOvertimeRequestAction({
                  employeeId: otEmployeeId,
                  locationId: currentLocation.location_id,
                  workDate: otWorkDate,
                  intervalStart: otIntervalStart,
                  intervalEnd: otIntervalEnd,
                  isOvernight: otIsOvernight,
                  reason: otReason,
                  attendanceId: matchingAtt?.attendance_id,
                  source: 'SUPERVISOR_MANUAL',
                });
                setOtSubmitting(false);
                if (!res.success || !res.request) {
                  setOtError(res.error || 'Could not submit overtime request.');
                  return;
                }
                setOtRequests([res.request, ...otRequests]);
                setFeedback({
                  type: 'success',
                  message: `Overtime request ${res.request.request_id} queued for payroll admin review.`,
                });
                setOtReason('');
                setOtModalOpen(false);
              }}
              className="space-y-4"
            >
              {otError && <FeedbackBanner type="error" message={otError} />}

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Site Worker *
                </label>
                <select
                  required
                  value={otEmployeeId}
                  onChange={(e) => setOtEmployeeId(e.target.value)}
                  className="control-input w-full"
                >
                  {siteEmployees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.name} ({emp.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Work Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={otWorkDate}
                    onChange={(e) => setOtWorkDate(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    OT Start *
                  </label>
                  <input
                    type="time"
                    required
                    value={otIntervalStart}
                    onChange={(e) => setOtIntervalStart(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    OT End *
                  </label>
                  <input
                    type="time"
                    required
                    value={otIntervalEnd}
                    onChange={(e) => setOtIntervalEnd(e.target.value)}
                    className="control-input w-full font-mono text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-storm-700 dark:text-[#C5CBD6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={otIsOvernight}
                  onChange={(e) => setOtIsOvernight(e.target.checked)}
                />
                <span>Interval crosses midnight (overnight attribution to work date)</span>
              </label>

              <div>
                <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Reason / Scope of Extra Work *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Describe task or shift handover reason (minimum 5 characters)..."
                  value={otReason}
                  onChange={(e) => setOtReason(e.target.value)}
                  className="control-input w-full text-xs py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setOtModalOpen(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={otSubmitting} className="btn-primary">
                  {otSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Submit OT Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
