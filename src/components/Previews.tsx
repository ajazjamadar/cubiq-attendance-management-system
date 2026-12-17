'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Monitor, Laptop, Tablet, Smartphone } from 'lucide-react';

const screens = {
  signin: ['Sign in', 'Unified sign-in page', Laptop, 'laptop'],
  admin: ['Overview', 'Administrator overview showing site and attendance totals', Monitor, 'desktop'],
  payroll: ['Payroll', 'Payroll overview with employee attendance and pay calculations', Laptop, 'laptop'],
  sites: ['Work sites', 'Site list with coordinates and assigned supervisors', Tablet, 'tablet'],
  supervisor: ['Field portal', 'Supervisor check-in and location verification', Smartphone, 'phone'],
  records: ['My shifts', 'Employee attendance history on a phone', Smartphone, 'phone'],
  hours: ['Attendance', 'Attendance log with check-in and check-out times', Laptop, 'laptop'],
  people: ['Employees', 'Employee directory with work assignments', Laptop, 'laptop'],
  overtime: ['Overtime', 'Overtime review queue', Laptop, 'laptop'],
  reports: ['Reports', 'Attendance reports and export options', Laptop, 'laptop'],
  shifts: ['Shift history', 'Site attendance history with open and completed shifts', Laptop, 'laptop'],
} as const;
export type Screen = keyof typeof screens;

export function Device({ screen }: { screen: Screen }) {
  const [, description, , device] = screens[screen];
  const [width, height] = device === 'phone' ? [390, 844] : device === 'tablet' ? [900, 1100]
    : screen === 'shifts' ? [1260, 900] : [1440, screen === 'hours' ? 960 : 930];
  return <div className={'ops-device ' + device}>
    <Image src={'/previews/' + screen + '.webp'} width={width} height={height} unoptimized alt={description + ' with sample data'} />
  </div>;
}

const tour = ['admin', 'payroll', 'sites', 'supervisor', 'records'] as const;
export function Tour() {
  const [selected, setSelected] = useState<Screen>('admin');
  return <div className="ops-tour">
    <div className="ops-topics" role="group" aria-label="Choose a product preview">
      {tour.map(key => {
        const [name, , Icon] = screens[key];
        return <button key={key} aria-pressed={selected === key} onClick={() => setSelected(key)}><Icon size={16} aria-hidden />{name}</button>;
      })}
    </div>
    <figure aria-live="polite">
      <div className="ops-stage"><Device screen={selected} /></div>
      <figcaption>{screens[selected][1]} · Sample data · <a className="site-text-link" href={'/previews/' + selected + '.webp'} target="_blank" rel="noreferrer">View full size ↗</a></figcaption>
    </figure>
  </div>;
}
