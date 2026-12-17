'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarCheck, Clock3, MapPinCheck, Pause, Play, ShieldCheck } from 'lucide-react';
import WorkplacePhoto, { type Scene } from './WorkplacePhoto';

const slides = [
  ['supervisor', MapPinCheck, 'GPS verified', '18 m from site · Within range'],
  ['workstations', CalendarCheck, 'Attendance recorded', 'Check-in · 8:55 am'],
  ['tablet', Clock3, 'Active shift', 'Started at 9:00 am'],
  ['cabin-install', ShieldCheck, 'Site verified', 'Indiranagar Studio'],
  ['plans', CalendarCheck, 'Attendance recorded', 'Check-out · 6:05 pm'],
] as const;
const workspaceScenes: Scene[] = ['coordinator', 'completed', 'tablet', 'partitions'];

export default function SiteHero({ name, workspaceHref, signIn = false }: {
  name?: string; workspaceHref?: string; signIn?: boolean;
}) {
  const scenes = signIn ? workspaceScenes : slides.map(slide => slide[0]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visited, setVisited] = useState<number[]>([0]);
  const [, Icon, status, detail] = slides[index];

  function show(i: number) {
    setIndex(i);
    setVisited(old => old.includes(i) ? old : [...old, i]);
  }
  useEffect(() => {
    if (!signIn) return;
    const motion = window.matchMedia('(min-width: 801px) and (prefers-reduced-motion: no-preference)');
    const update = () => setPlaying(motion.matches);
    update();
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, [signIn]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => show((index + 1) % scenes.length), 6500);
    return () => clearTimeout(timer);
  }, [playing, index, scenes.length]);

  const photos = <div className="hero-photos">{visited.map(i =>
    <WorkplacePhoto key={i} scene={scenes[i]} active={i === index} priority={i === 0 && !signIn} />
  )}</div>;
  if (signIn) return <div className="auth-image ops-signin" role="region" aria-label="Workplace photography" aria-roledescription="carousel">
    {photos}
    <div>
      <strong>Your workday.<br />Simplified.</strong>
      <p>One connected workspace for attendance, site operations and workforce management.</p>
      <div className="ops-dots">
        {scenes.map((scene, i) => <button key={scene} type="button" aria-label={'Show photo ' + (i + 1)}
          aria-pressed={index === i} onClick={() => { setPlaying(false); show(i); }} />)}
        <button type="button" aria-label={playing ? 'Pause slideshow' : 'Play slideshow'} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
      </div>
    </div>
  </div>;

  return <section className="home-hero ops-hero" aria-roledescription="carousel" aria-label="Workforce operations">
    {photos}
    <div className="site-width hero-inner">
      <div className="home-hero-copy">
        <p className="site-kicker">{name ? 'Welcome back, ' + name : 'CUBIQ Workforce Operations'}</p>
        <h1>Built for the<br />people who build<br />workspaces.</h1>
        <p className="home-hero-description">Manage attendance, working hours, overtime and payroll across your work sites through one connected workspace.</p>
        <div className="home-hero-actions">
          <Link href={workspaceHref ?? '/workspace'} className="site-button">Open Workspace <ArrowRight size={18} aria-hidden /></Link>
          <Link href="/features" className="site-button site-button-outline">Explore Features <ArrowUpRight size={17} aria-hidden /></Link>
        </div>
      </div>
      <div className="hero-bottom">
        <div className="hero-controls">
          <button type="button" aria-label="Previous slide" onClick={() => show((index + scenes.length - 1) % scenes.length)}><ArrowLeft size={19} /></button>
          <button type="button" aria-label="Next slide" onClick={() => show((index + 1) % scenes.length)}><ArrowRight size={19} /></button>
          <span>0{index + 1}</span>
          <span className="hero-progress" aria-hidden><i style={{ width: 100 / scenes.length + '%', transform: 'translateX(' + index * 100 + '%)' }} /></span>
          <span>0{scenes.length}</span>
        </div>
        <div className="hero-caption" aria-live="polite" aria-atomic="true" aria-label="Sample site activity">
          <span><Icon size={23} aria-hidden /></span>
          <div key={status} className="hero-slide"><strong>{status}</strong><small>{detail}</small></div>
        </div>
      </div>
    </div>
  </section>;
}
