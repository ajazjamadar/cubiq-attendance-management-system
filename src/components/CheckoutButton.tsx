'use client';

import { useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { markEmployeeCheckOutAction, markSupervisorCheckOutAction } from '@/app/actions/attendance';
import { getDateInTimeZone, getTimeInTimeZone } from '@/lib/date-utils';
import type { Shift } from '@/lib/shifts';

interface Props {
  record: Shift;
  timezone?: string;
  locationId?: string;
  bypassGeofence?: boolean;
  onComplete?: (time: string) => void;
}

function locate() {
  return new Promise<GeolocationCoordinates>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This device does not support location verification.'));
    navigator.geolocation.getCurrentPosition(position => resolve(position.coords),
      () => reject(new Error('Allow location access and try again at the work site.')),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  });
}

export default function CheckoutButton({ record, timezone, locationId, bypassGeofence, onComplete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [manual, setManual] = useState(false);
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const historical = record.date !== getDateInTimeZone(timezone);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const customTime = manual ? time : undefined;
      const coords = !bypassGeofence && 'employee_id' in record ? await locate() : undefined;
      const result = 'employee_id' in record
        ? await markEmployeeCheckOutAction({
            attendanceId: record.attendance_id, customTime, locationId, bypassGeofence,
            latitude: coords?.latitude, longitude: coords?.longitude,
          })
        : await markSupervisorCheckOutAction(record.attendance_id, customTime);
      if (!result.success || !result.time) {
        setError(result.message);
        return;
      }
      dialog.current?.close();
      onComplete?.(result.time);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check out. Check your connection and location permissions.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn-primary text-xs whitespace-nowrap" aria-label={`Check out ${record.name}`}
        onClick={() => {
          setError('');
          setManual(historical);
          setTime(historical ? '' : getTimeInTimeZone(timezone));
          dialog.current?.showModal();
        }}>
        <LogOut size={15} aria-hidden /> Check out
      </button>
      <dialog ref={dialog} aria-label={`Check out ${record.name}`} onCancel={event => { if (busy) event.preventDefault(); }}
        className="m-auto w-[min(92vw,410px)] rounded-2xl bg-[var(--surface)] text-[var(--ink)] p-6 text-left whitespace-normal backdrop:bg-black/50">
        <form className="space-y-4 text-sm font-normal" onSubmit={submit}>
          <h2 className="font-bold text-xl">Check out {record.name}</h2>
          <p>{record.date} · Checked in at {record.check_in}</p>
          {!historical && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={manual} onChange={e => setManual(e.target.checked)} />
              Choose a different check-out time
            </label>
          )}
          {manual ? (
            <label className="block">Check-out time ({timezone || 'Asia/Kolkata'})
              <input className="control-input w-full mt-2" type="time" step="1" required value={time} onChange={e => setTime(e.target.value)} />
            </label>
          ) : <p>Use the current site time ({timezone || 'Asia/Kolkata'}).</p>}
          {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
          <div className="flex gap-2 justify-end flex-wrap">
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Confirm check-out'}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
