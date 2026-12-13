'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { EmployeePayroll, numberToIndianWords } from '@/lib/payroll';
import { formatMinutesAsHHMM } from '@/lib/overtime-engine';
import { X, Printer, SlidersHorizontal } from 'lucide-react';

interface PayslipModalProps {
  payslip: EmployeePayroll;
  selectedMonth: string; // YYYY-MM
  initialOvertimeBonus?: number;
  onClose: () => void;
}

function formatMonthYear(ym: string): { monthName: string; year: string; full: string } {
  const [y, m] = ym.split('-').map((n) => parseInt(n, 10));
  const date = new Date(y || 2026, (m || 1) - 1, 1);
  const monthName = date.toLocaleString('en-US', { month: 'long' });
  const year = String(date.getFullYear());
  return { monthName, year, full: `${monthName} ${year}` };
}

function formatDateDmy(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function getDefaultPayDate(ym: string): string {
  const [y, m] = ym.split('-').map((n) => parseInt(n, 10));
  if (!y || !m) return formatDateDmy(new Date().toISOString());
  const lastDay = new Date(y, m, 0);
  const dd = String(lastDay.getDate()).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${dd}-${mm}-${y}`;
}

function formatSlipAmount(val: number): string {
  const n = Math.max(0, Math.round(val));
  return `${n.toLocaleString('en-IN')}/-`;
}

export default function PayslipModal({
  payslip,
  selectedMonth,
  initialOvertimeBonus,
  onClose,
}: PayslipModalProps) {
  const { monthName, full: monthYearLabel } = useMemo(
    () => formatMonthYear(selectedMonth),
    [selectedMonth]
  );

  // Proportional default breakdown matching CUBIQ template (50% Basic, 30% HRA, 0% Conveyance, 20% Special)
  const defaultBasic = Math.round(payslip.monthlyPay * 0.5);
  const defaultHra = Math.round(payslip.monthlyPay * 0.3);
  const defaultSpecial = Math.max(0, payslip.monthlyPay - defaultBasic - defaultHra);

  const [showCustomize, setShowCustomize] = useState(false);

  // Summary customizable metadata
  const [panNumber, setPanNumber] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [dateOfJoining, setDateOfJoining] = useState(() =>
    payslip.dateOfJoining ? formatDateDmy(payslip.dateOfJoining) : '—'
  );
  const [payDate, setPayDate] = useState(() => getDefaultPayDate(selectedMonth));

  // Earnings fields
  const [basicSalary, setBasicSalary] = useState(defaultBasic);
  const [hra, setHra] = useState(defaultHra);
  const [conveyance, setConveyance] = useState(0);
  const [specialAllowance, setSpecialAllowance] = useState(defaultSpecial);
  const [overtimeBonus, setOvertimeBonus] = useState(() =>
    typeof initialOvertimeBonus === 'number'
      ? Math.max(0, Math.round(initialOvertimeBonus))
      : Math.max(0, Math.round(payslip.otAmountInr || 0))
  );

  // Deductions fields
  const [pf, setPf] = useState(0);
  const [esi, setEsi] = useState(0);
  const [professionalTax, setProfessionalTax] = useState(0);
  const [tds, setTds] = useState(0);
  const [lossOfPay, setLossOfPay] = useState(payslip.leaveDeductions);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const grossEarnings = basicSalary + hra + conveyance + specialAllowance + overtimeBonus;
  const totalDeductions = pf + esi + professionalTax + tds + lossOfPay;
  const netPay = Math.max(0, grossEarnings - totalDeductions);
  const netPayWords = numberToIndianWords(netPay);

  const summaryLeft = [
    { label: 'Employee Name', value: payslip.name },
    { label: 'Employee ID', value: payslip.employeeId },
    { label: 'Designation', value: payslip.designation },
    { label: 'Pan Number', value: panNumber.trim() || '—' },
    { label: 'Bank A/C Number', value: bankAccount.trim() || '—' },
  ];

  const summaryRight = [
    { label: 'Date Of Joining', value: dateOfJoining.trim() || '—' },
    { label: 'Pay Period', value: monthName },
    { label: 'Pay Date', value: payDate.trim() || '—' },
    { label: 'Over All Days', value: String(payslip.standardWorkingDays) },
    { label: 'Days Worked', value: String(payslip.payableDays) },
  ];

  const useGroupedOtLines =
    payslip.otRateLines.length > 0 &&
    Math.abs(overtimeBonus - Math.round(payslip.otAmountInr || 0)) <= 1;

  const earningsRows = [
    { label: 'Basic Salary', value: basicSalary },
    { label: 'House Rent Allowance', value: hra },
    { label: 'Conveyance Allowance', value: conveyance },
    { label: 'Special Allowance', value: specialAllowance },
    ...(useGroupedOtLines
      ? payslip.otRateLines.map((line) => ({
          label: `${line.label} (${formatMinutesAsHHMM(line.payableMinutes)})`,
          value: Math.round(line.amountInr),
        }))
      : [{ label: 'Overtime/Bonus', value: overtimeBonus }]),
  ];

  const deductionRows = [
    { label: 'Provident Fund (PF)', value: pf },
    { label: 'ESI', value: esi },
    { label: 'Professional Tax', value: professionalTax },
    { label: 'Income Tax (TDS)', value: tds },
    { label: 'Loss of Pay/Others', value: lossOfPay },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Payslip for ${payslip.name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] max-h-[92vh] flex flex-col rounded-2xl bg-storm-100 dark:bg-[#181B1F] border border-storm-200 dark:border-white/[0.12] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Control Toolbar (pinned, hidden when printing) */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-white dark:bg-[#181B1F] border-b border-storm-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7]">
              Payslip Preview
            </span>
            <span className="text-xs font-mono text-storm-600 dark:text-[#A3AAB7]">
              • {payslip.employeeId}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomize((v) => !v)}
              className="btn-secondary min-h-[38px] px-3 py-1.5 text-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showCustomize ? 'Hide fields' : 'Customize fields'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-primary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white hover:bg-storm-100 dark:hover:bg-white/[0.06] transition"
              aria-label="Close payslip"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto">
        {/* Optional Editable Overrides Panel (hidden when printing) */}
        {showCustomize && (
          <div className="p-4 sm:px-6 bg-white dark:bg-[#121416] border-b border-storm-200 dark:border-white/[0.08] space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  PAN Number
                </label>
                <input
                  type="text"
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value)}
                  placeholder="Optional PAN"
                  className="control-input min-h-[36px] w-full text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Bank A/C Number
                </label>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  placeholder="Optional Account"
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Date Of Joining
                </label>
                <input
                  type="text"
                  value={dateOfJoining}
                  onChange={(e) => setDateOfJoining(e.target.value)}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Pay Date
                </label>
                <input
                  type="text"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Basic (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  HRA (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={hra}
                  onChange={(e) => setHra(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Conveyance (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={conveyance}
                  onChange={(e) => setConveyance(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Special Allow. (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={specialAllowance}
                  onChange={(e) => setSpecialAllowance(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Overtime/Bonus
                </label>
                <input
                  type="number"
                  min={0}
                  value={overtimeBonus}
                  onChange={(e) => setOvertimeBonus(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  PF (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={pf}
                  onChange={(e) => setPf(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  ESI (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={esi}
                  onChange={(e) => setEsi(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Prof. Tax (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={professionalTax}
                  onChange={(e) => setProfessionalTax(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  TDS (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={tds}
                  onChange={(e) => setTds(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-storm-700 dark:text-[#A3AAB7] mb-1">
                  Loss of Pay (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={lossOfPay}
                  onChange={(e) => setLossOfPay(Math.max(0, Number(e.target.value) || 0))}
                  className="control-input min-h-[36px] w-full text-xs font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* Official A4 White Payslip Document (Always Light-Paper Official Theme) */}
        <div className="p-3 sm:p-6 overflow-x-auto">
          <article
            id="cubiq-payslip-sheet"
            className="mx-auto w-full bg-white text-[#111827] shadow-md flex flex-col justify-between overflow-hidden border border-[#D1D5DB]"
          >
            <div>
              {/* 1. Top Gray Header Banner */}
              <header className="bg-[#DFE1E5] px-6 sm:px-10 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/brand/cubiq-symbol-light.svg"
                    alt="CUBIQ Logo"
                    className="h-14 w-14 object-contain shrink-0"
                  />
                  <div>
                    <div className="text-2xl sm:text-[28px] font-black tracking-[0.22em] text-[#111827] leading-none">
                      CUBIQ
                    </div>
                    <div className="text-[10px] font-semibold tracking-[0.26em] text-[#374151] mt-1.5 uppercase">
                      INTERIOR &amp; MODULAR
                    </div>
                  </div>
                </div>

                <div className="sm:text-right">
                  <div className="text-xs font-medium text-[#374151]">
                    Payslip For The Month
                  </div>
                  <div className="text-base font-bold text-[#111827] mt-0.5">
                    {monthYearLabel}
                  </div>
                </div>
              </header>

              {/* Main Body with Centered Cube Watermark */}
              <div className="relative px-6 sm:px-10 pt-8 pb-6 overflow-hidden">
                <img
                  src="/brand/cubiq-symbol-black.svg"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-56 h-56 opacity-[0.06]"
                />

                <div className="relative z-10">
                  {/* 2. EMPLOYEE SUMMARY Section */}
                  <section aria-labelledby="payslip-employee-summary">
                    <h2
                      id="payslip-employee-summary"
                      className="text-center text-xs font-semibold tracking-[0.25em] text-[#283B6D] uppercase"
                    >
                      EMPLOYEE SUMMARY
                    </h2>

                    <div className="mt-2.5 mb-2 flex items-center">
                      <span className="w-[1px] h-2 bg-[#6B7280]" />
                      <div className="flex-1 border-t border-[#9CA3AF]" />
                      <span className="w-[1px] h-2 bg-[#6B7280]" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 text-xs">
                      <div>
                        {summaryLeft.map((row) => (
                          <div
                            key={row.label}
                            className="py-2 border-b border-[#D1D5DB] flex items-center justify-between gap-4"
                          >
                            <span className="text-[#1F2937] font-medium">{row.label}</span>
                            <span className="text-[#111827] font-medium text-right">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div>
                        {summaryRight.map((row) => (
                          <div
                            key={row.label}
                            className="py-2 border-b border-[#D1D5DB] flex items-center justify-between gap-4"
                          >
                            <span className="text-[#1F2937] font-medium">{row.label}</span>
                            <span className="text-[#111827] font-medium text-right">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* 3. EARNINGS & DEDUCTIONS Two-Column Ledger */}
                  <section
                    aria-label="Earnings and deductions breakdown"
                    className="mt-9 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6 text-xs"
                  >
                    {/* Earnings Column */}
                    <div>
                      <h3 className="text-xs font-semibold tracking-[0.25em] text-[#283B6D] uppercase pb-2 border-b border-[#6B7280]">
                        EARNINGS
                      </h3>
                      <div className="pt-1.5 space-y-0.5">
                        {earningsRows.map((row) => (
                          <div
                            key={row.label}
                            className="py-1.5 flex items-center justify-between gap-4"
                          >
                            <span className="text-[#1F2937] font-medium">{row.label}</span>
                            <span className="text-[#111827] font-medium font-mono tabular-nums">
                              {formatSlipAmount(row.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 py-2 border-t border-b border-[#6B7280] flex items-center justify-between font-bold text-[#111827]">
                        <span>Gross Earnings</span>
                        <span className="font-mono tabular-nums">
                          {formatSlipAmount(grossEarnings)}
                        </span>
                      </div>
                    </div>

                    {/* Deductions Column */}
                    <div>
                      <h3 className="text-xs font-semibold tracking-[0.25em] text-[#283B6D] uppercase pb-2 border-b border-[#6B7280]">
                        DEDUCTIONS
                      </h3>
                      <div className="pt-1.5 space-y-0.5">
                        {deductionRows.map((row) => (
                          <div
                            key={row.label}
                            className="py-1.5 flex items-center justify-between gap-4"
                          >
                            <span className="text-[#1F2937] font-medium">{row.label}</span>
                            <span className="text-[#111827] font-medium font-mono tabular-nums">
                              {formatSlipAmount(row.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 py-2 border-t border-b border-[#6B7280] flex items-center justify-between font-bold text-[#111827]">
                        <span>Total Deductions</span>
                        <span className="font-mono tabular-nums">
                          {formatSlipAmount(totalDeductions)}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* 4. Highlighted NET PAY Banner */}
                  <div className="mt-7 bg-[#DFE1E5] px-5 sm:px-7 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold tracking-[0.14em] text-[#374151] uppercase">
                        NET PAY
                      </div>
                      <div className="text-xs font-medium text-[#111827] mt-0.5">
                        {netPayWords} Rupees Only
                      </div>
                    </div>

                    <div className="text-lg sm:text-xl font-bold tracking-wide text-[#111827] font-mono tabular-nums">
                      RS {netPay.toLocaleString('en-IN')}/-
                    </div>
                  </div>

                  {/* Computer Generated Note */}
                  <p className="mt-4 text-center text-[11px] italic text-[#9CA3AF]">
                    -This is a computer generated payslip.-
                  </p>

                  {/* 5. Company Details Footer */}
                  <div className="mt-10 text-[#6B7280]">
                    <div className="text-xs font-medium tracking-wider mb-1.5">
                      Company Details
                    </div>
                    <ul className="text-[11px] space-y-0.5 list-disc list-inside leading-relaxed">
                      <li>Company email - cubiq2025@gmail.com</li>
                      <li>Contact Number - +91 77955 70181</li>
                      <li>Company Address - 2nd Cross Manoranpalya Rt nagar Bengaluru 560032</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* 6. Deep Blue Bottom Accent Bar */}
            <div className="h-4 w-full bg-[#004A8C]" aria-hidden="true" />
          </article>
        </div>
        </div>
      </div>
    </div>
  );
}
