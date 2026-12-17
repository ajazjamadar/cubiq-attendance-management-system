'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search } from 'lucide-react';

const articles = [
  ['Getting Started', 'How do I access my workspace?', 'Open Workspace and enter the login ID and password your administrator provided. The same form opens the right workspace for your account.'],
  ['Getting Started', 'How do I recover my login details?', 'Ask your administrator to confirm your login ID or reset your password. There is no self-service password reset. Never send your password to another person.'],
  ['Location Services', 'Why does the application require location access?', 'When you record attendance, the app checks the location of the device submitting the entry. Allow precise location in your browser. Check-in and check-out require a fresh reading within the assigned site boundary, up to 100 metres.'],
  ['Working Hours', 'Can I have multiple shifts in a day?', 'Yes. A supervisor can check you out and select Check in again when you return. Shifts on the same day must not overlap.'],
  ['Attendance', 'What happens if a check-out is missing?', 'The shift stays open. Tell your supervisor or administrator the site, date and actual finish time so they can review the entry. Employees can view their own records and cannot edit the times.'],
  ['Working Hours', 'How are working hours calculated?', 'Each completed shift runs from check-in to check-out. Gaps between shifts are excluded. Payroll uses the recorded intervals and the applicable break and overtime rules.'],
  ['Overtime', 'How is overtime reviewed?', 'Supervisors can submit an overtime request with the date, times and reason. An administrator reviews the request and can approve all or part of it, return it for correction or reject it.'],
  ['Installation', 'How do I install CUBIQ OPS?', 'On Android, open the site in Chrome and choose Install App or Add to Home screen. On iPhone, open it in Safari and select Share, then Add to Home Screen.'],
  ['Technical Support', 'Who should I contact for technical support?', 'Contact your site supervisor or CUBIQ administrator. Include the page, the approximate time, your browser and the error message. Leave passwords and sensitive employee details out of screenshots.'],
  ['Attendance', 'How do I record a shift?', 'In the field portal, select the assigned work site and find the employee. Check in when work starts. When the shift ends, select Check out, review the time and confirm. Allow location access both times.'],
  ['Location Services', 'Why is my location being rejected?', 'Check that the selected site is correct. Enable precise location for your browser and device, switch on automatic date and time, move to a clear spot inside the boundary and refresh GPS. If the map pin looks wrong, ask your administrator to check the work site settings.'],
  ['Payroll', 'Where can I check the hours used for payroll?', 'Review the dates and recorded shifts in your employee workspace. Ask your administrator to check missing entries or disputed overtime before payroll is prepared.'],
  ['Installation', 'What if the install button is missing?', 'Open this site directly in your browser. If the app is already installed, use its home screen icon. Otherwise follow the manual steps on the Install App page.'],
] as const;

export default function HelpTopics({ search = false }: { search?: boolean }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All topics');
  const topics = ['All topics', ...new Set(articles.map(a => a[0])), 'FAQs'];
  const words = query.trim().toLowerCase().split(/\s+/);
  const visible = articles.filter((entry, i) => {
    if (!search) return i < 9;
    if (category === 'FAQs' && i >= 9) return false;
    if (category !== 'FAQs' && category !== 'All topics' && category !== entry[0]) return false;
    return words.every(word => entry.join(' ').toLowerCase().includes(word));
  });
  return <div className="ops-help">
    {search && <>
      <div className="ops-search"><Search size={20} aria-hidden /><input aria-label="Search help articles" type="search"
        value={query} onChange={e => setQuery(e.target.value)} placeholder="Search sign-in, shifts, GPS…" /></div>
      <div className="ops-topics" role="group" aria-label="Filter by topic">
        {topics.map(topic => <button key={topic} aria-pressed={category === topic} onClick={() => setCategory(topic)}>{topic}</button>)}
      </div>
      <p className="ops-count" role="status">{visible.length} {visible.length === 1 ? 'article' : 'articles'}</p>
    </>}
    {visible.map(([topic, question, answer]) => <details key={question}>
      <summary>{question} <ChevronDown size={19} aria-hidden /></summary>
      <p>{answer} {topic === 'Installation' && <Link className="site-text-link" href="/install">Installation guide</Link>}
        {question === articles[0][1] && <Link className="site-text-link" href="/workspace">Open Workspace</Link>}</p>
    </details>)}
    {!visible.length && <p>No matches. <button className="site-text-link" onClick={() => { setQuery(''); setCategory('All topics'); }}>Clear search and filters</button></p>}
  </div>;
}
