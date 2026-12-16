'use client';

import React, { useState } from 'react';
import { HolidayRecord, OvertimePolicy, SiteLocation } from '@/types';
import {
  saveOvertimePolicyAction,
  createHolidayAction,
  deleteHolidayAction,
} from '@/app/actions/overtime';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import { Plus, Save, Trash2, Calendar, Sliders, Loader2 } from 'lucide-react';

interface Props {
  locations: SiteLocation[];
  initialPolicies: OvertimePolicy[];
  initialHolidays: HolidayRecord[];
  onPoliciesChange?: (next: OvertimePolicy[]) => void;
  onHolidaysChange?: (next: HolidayRecord[]) => void;
}

export default function OvertimePolicyPanel({
  locations,
  initialPolicies,
  initialHolidays,
  onPoliciesChange,
  onHolidaysChange,
}: Props) {
  const [policies, setPolicies] = useState<OvertimePolicy[]>(initialPolicies);
  const [holidays, setHolidays] = useState<HolidayRecord[]>(initialHolidays);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const first = policies[0];
  const [name, setName] = useState(first?.name || 'Standard Daily OT Policy');
  const [locationId, setLocationId] = useState(first?.location_id || 'GLOBAL');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().split('T')[0]);
  const [mode, setMode] = useState<OvertimePolicy['mode']>(first?.mode || 'BEYOND_SCHEDULE');
  const [dailyThresholdMins, setDailyThresholdMins] = useState<number>(
    first?.daily_threshold_minutes ?? 480
  );
  const [weeklyThresholdMins, setWeeklyThresholdMins] = useState<string>(
    first?.weekly_threshold_minutes ? String(first.weekly_threshold_minutes) : ''
  );
  const [breakMins, setBreakMins] = useState<number>(first?.unpaid_break_minutes ?? 60);
  const [rateType, setRateType] = useState<OvertimePolicy['rate_type']>(
    first?.rate_type || 'MULTIPLIER'
  );
  const [fixedRate, setFixedRate] = useState<number>(first?.fixed_hourly_rate ?? 200);
  const [multiplier, setMultiplier] = useState<number>(first?.multiplier ?? 1.5);
  const [restDayWeekday, setRestDayWeekday] = useState<number>(first?.rest_day_weekday ?? 0);
  const [restDayMult, setRestDayMult] = useState<number>(first?.rest_day_multiplier ?? 1.5);
  const [holidayMult, setHolidayMult] = useState<number>(first?.holiday_multiplier ?? 2.0);
  const [roundingMins, setRoundingMins] = useState<1 | 5 | 15 | 30>(first?.rounding_minutes ?? 15);
  const [roundingMode, setRoundingMode] = useState<OvertimePolicy['rounding_mode']>(
    first?.rounding_mode || 'NEAREST'
  );
  const [requiresApproval, setRequiresApproval] = useState<boolean>(
    first?.requires_approval ?? true
  );
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Holiday form
  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');
  const [holSite, setHolSite] = useState('ALL');
  const [savingHol, setSavingHol] = useState(false);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setFeedback(null);

    const res = await saveOvertimePolicyAction({
      name,
      locationId,
      effectiveFrom,
      mode,
      dailyThresholdMinutes: dailyThresholdMins,
      weeklyThresholdMinutes:
        weeklyThresholdMins.trim() !== '' ? Number(weeklyThresholdMins) : undefined,
      unpaidBreakMinutes: breakMins,
      rateType,
      fixedHourlyRate: rateType === 'FIXED_HOURLY' ? fixedRate : undefined,
      multiplier: rateType === 'MULTIPLIER' ? multiplier : undefined,
      restDayWeekday,
      restDayMultiplier: restDayMult,
      holidayMultiplier: holidayMult,
      roundingMinutes: roundingMins,
      roundingMode,
      requiresApproval,
    });

    if (!res.success || !res.policy) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to save overtime policy.' });
      setSavingPolicy(false);
      return;
    }

    const next = [res.policy, ...policies.filter((p) => p.policy_id !== res.policy!.policy_id)];
    setPolicies(next);
    onPoliciesChange?.(next);
    setFeedback({
      type: 'success',
      msg: `Effective-dated OT Policy "${res.policy.name}" saved (effective from ${res.policy.effective_from}).`,
    });
    setSavingPolicy(false);
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHol(true);
    setFeedback(null);

    const res = await createHolidayAction({
      date: holDate,
      name: holName,
      locationId: holSite,
    });
    if (!res.success || !res.holiday) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to add holiday.' });
      setSavingHol(false);
      return;
    }

    const next = [...holidays, res.holiday];
    setHolidays(next);
    onHolidaysChange?.(next);
    setHolDate('');
    setHolName('');
    setFeedback({ type: 'success', msg: `Added holiday "${res.holiday.name}" on ${res.holiday.date}.` });
    setSavingHol(false);
  };

  const handleDeleteHoliday = async (id: string) => {
    const res = await deleteHolidayAction(id);
    if (res.success) {
      const next = holidays.filter((h) => h.holiday_id !== id);
      setHolidays(next);
      onHolidaysChange?.(next);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Effective-Dated OT Policy Form */}
        <form
          onSubmit={handleSavePolicy}
          className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-storm-200 dark:border-white/[0.08]">
            <Sliders className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            <div>
              <h2 className="font-bold text-base text-storm-900 dark:text-[#F4F5F7]">
                Overtime Policy Settings (Effective-Dated)
              </h2>
              <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                New effective dates preserve prior finalized payroll periods automatically.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Policy Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="control-input w-full text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Effective From *
              </label>
              <input
                type="date"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="control-input w-full text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Site Scope
              </label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="control-input w-full text-xs"
              >
                <option value="GLOBAL">All Sites (Global Default)</option>
                {locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.location_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Calculation Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as OvertimePolicy['mode'])}
                className="control-input w-full text-xs"
              >
                <option value="BEYOND_SCHEDULE">Minutes beyond regular daily threshold</option>
                <option value="OUTSIDE_WINDOW">Work outside scheduled site window</option>
                <option value="SEPARATE_EXTRA">Separately submitted extra OT requests only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Daily Threshold (m)
              </label>
              <input
                type="number"
                min={60}
                max={1440}
                value={dailyThresholdMins}
                onChange={(e) => setDailyThresholdMins(Math.max(60, Number(e.target.value) || 480))}
                className="control-input w-full text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Weekly Cap (m)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Optional e.g. 2880"
                value={weeklyThresholdMins}
                onChange={(e) => setWeeklyThresholdMins(e.target.value)}
                className="control-input w-full text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Unpaid Break (m)
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={breakMins}
                onChange={(e) => setBreakMins(Math.max(0, Number(e.target.value) || 0))}
                className="control-input w-full text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Rounding
              </label>
              <div className="flex gap-1">
                <select
                  value={roundingMins}
                  onChange={(e) => setRoundingMins(Number(e.target.value) as 1 | 5 | 15 | 30)}
                  className="control-input w-1/2 text-xs px-2"
                >
                  <option value={1}>1m</option>
                  <option value={5}>5m</option>
                  <option value={15}>15m</option>
                  <option value={30}>30m</option>
                </select>
                <select
                  value={roundingMode}
                  onChange={(e) => setRoundingMode(e.target.value as OvertimePolicy['rounding_mode'])}
                  className="control-input w-1/2 text-xs px-2"
                >
                  <option value="NEAREST">Near</option>
                  <option value="FLOOR">Down</option>
                  <option value="CEIL">Up</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Rate Basis
              </label>
              <select
                value={rateType}
                onChange={(e) => setRateType(e.target.value as OvertimePolicy['rate_type'])}
                className="control-input w-full text-xs"
              >
                <option value="FIXED_HOURLY">Fixed Final OT Hourly Rate (₹/hr)</option>
                <option value="MULTIPLIER">Multiplier on Base Salary Hourly Rate</option>
              </select>
            </div>
            {rateType === 'FIXED_HOURLY' ? (
              <div className="col-span-2">
                <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Final Rate (₹ / hr) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={fixedRate}
                  onChange={(e) => setFixedRate(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input w-full text-xs font-mono font-bold"
                />
              </div>
            ) : (
              <div className="col-span-2">
                <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Regular Multiplier (e.g. 1.5x) *
                </label>
                <input
                  type="number"
                  min={0.5}
                  step="0.1"
                  value={multiplier}
                  onChange={(e) => setMultiplier(Math.max(0.5, Number(e.target.value) || 1.5))}
                  className="control-input w-full text-xs font-mono font-bold"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Rest Day
              </label>
              <select
                value={restDayWeekday}
                onChange={(e) => setRestDayWeekday(Number(e.target.value))}
                className="control-input w-full text-xs"
              >
                <option value={0}>Sunday</option>
                <option value={6}>Saturday</option>
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Rest Day Mult.
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                value={restDayMult}
                onChange={(e) => setRestDayMult(Math.max(1, Number(e.target.value) || 1.5))}
                className="control-input w-full text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                Holiday Mult.
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                value={holidayMult}
                onChange={(e) => setHolidayMult(Math.max(1, Number(e.target.value) || 2.0))}
                className="control-input w-full text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-storm-200 dark:border-white/[0.08]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
                className="accent-brand-700"
              />
              <span>Require Admin approval before OT becomes payable</span>
            </label>

            <button type="submit" disabled={savingPolicy} className="btn-primary text-xs">
              {savingPolicy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save New Policy Version</span>
            </button>
          </div>
        </form>

        {/* Right: Holidays Calendar + Active Policy Versions */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleAddHoliday}
            className="glass-panel rounded-2xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-storm-200 dark:border-white/[0.08]">
              <Calendar className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <h3 className="font-bold text-sm text-storm-900 dark:text-[#F4F5F7]">
                Holiday Calendar (Precedes Rest Day)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="control-input min-h-[38px] text-xs font-mono"
              />
              <input
                type="text"
                required
                placeholder="Holiday name (e.g. Republic Day)"
                value={holName}
                onChange={(e) => setHolName(e.target.value)}
                className="control-input min-h-[38px] text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={holSite}
                onChange={(e) => setHolSite(e.target.value)}
                className="control-input min-h-[38px] text-xs flex-1"
              >
                <option value="ALL">All Sites</option>
                {locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.location_name}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={savingHol} className="btn-primary min-h-[38px] px-3 text-xs">
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="divide-y divide-storm-200 dark:divide-white/[0.06] max-h-40 overflow-y-auto pt-1">
              {holidays.length === 0 ? (
                <p className="text-storm-500 dark:text-[#A3AAB7] py-2">No holidays added yet.</p>
              ) : (
                holidays.map((h) => (
                  <div key={h.holiday_id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{h.date}</span> — {h.name}{' '}
                      <span className="text-storm-500">({h.location_id})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHoliday(h.holiday_id)}
                      className="text-red-600 hover:text-red-500 p-1"
                      aria-label={`Delete ${h.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </form>

          <div className="glass-panel rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="font-bold text-sm text-storm-900 dark:text-[#F4F5F7]">
              Effective Policy History ({policies.length})
            </h3>
            <div className="divide-y divide-storm-200 dark:divide-white/[0.06] max-h-48 overflow-y-auto">
              {policies.map((p) => (
                <div key={p.policy_id} className="py-2 space-y-0.5">
                  <div className="flex items-center justify-between font-bold">
                    <span>{p.name}</span>
                    <span className="font-mono text-brand-700 dark:text-brand-400">
                      {p.effective_from}
                    </span>
                  </div>
                  <div className="text-storm-600 dark:text-[#A3AAB7] font-mono">
                    {p.location_id} • {p.mode} •{' '}
                    {p.rate_type === 'FIXED_HOURLY'
                      ? `₹${p.fixed_hourly_rate}/hr`
                      : `${p.multiplier}x base`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
