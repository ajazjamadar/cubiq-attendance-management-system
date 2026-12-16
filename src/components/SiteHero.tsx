'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarCheck, MapPinCheck } from 'lucide-react';

const slides = [
  {
    image: '/site-check-in.webp',
    alt: 'A site supervisor checking his phone during an office fit-out',
    title: 'Every site.',
    line: 'Every shift.',
    copy: 'Record attendance, review hours and prepare payroll across your work sites with CUBIQ OPS.',
    icon: MapPinCheck,
    feature: 'GPS check-in',
    detail: 'Location verification at each site',
  },
  {
    image: '/shift-review.webp',
    alt: 'Two site supervisors reviewing a tablet on the office floor',
    title: 'Catch missed',
    line: 'check-outs.',
    copy: 'Review daily hours with your crew and catch missed punches early.',
    icon: CalendarCheck,
    feature: 'Shift review',
    detail: 'Daily hours and overtime requests',
  },
];

export default function SiteHero({ name, workspaceHref }: { name?: string; workspaceHref?: string }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const Icon = slide.icon;
  const step = (delta: number) => setIndex(current => (current + delta + slides.length) % slides.length);

  return (
    <section className="home-hero" aria-roledescription="carousel" aria-label="Workforce operations">
      <div className="hero-photos">
        {slides.map(({ image, alt }, i) => (
          <Image key={image} src={image} alt={alt} fill priority={i === 0} unoptimized
            decoding={i === 0 ? 'sync' : 'async'}
            aria-hidden={index !== i} className={i === index ? 'is-active' : ''} />
        ))}
      </div>
      <div className="site-width hero-inner">
        <div className="home-hero-copy">
          <p className="site-kicker">{name ? 'Welcome back, ' + name : 'Attendance & payroll'}</p>
          <div aria-live="polite" aria-atomic="true">
            <div key={slide.title} className="hero-slide">
              <h1>{slide.title}<br />{slide.line}</h1>
              <p className="home-hero-description">{slide.copy}</p>
            </div>
          </div>
          <div className={workspaceHref ? 'home-hero-actions signed-in' : 'home-hero-actions'}>
            <Link href={workspaceHref ?? '/workspace'} className="site-button">
              {workspaceHref ? 'Continue to workspace' : 'Open workspace'} <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/features" className="site-button site-button-outline">Explore features <ArrowUpRight size={17} aria-hidden /></Link>
          </div>
        </div>
        <div className="hero-bottom">
          <div className="hero-controls">
            <button type="button" aria-label="Previous slide" onClick={() => step(-1)}><ArrowLeft size={19} /></button>
            <button type="button" aria-label="Next slide" onClick={() => step(1)}><ArrowRight size={19} /></button>
            <span aria-hidden="true">0{index + 1}</span>
            <span className="hero-progress" aria-hidden="true"><i style={{ transform: `translateX(${index * 100}%)` }} /></span>
            <span aria-hidden="true">0{slides.length}</span>
          </div>
          <div className="hero-caption">
            <span><Icon size={23} aria-hidden="true" /></span>
            <div><strong>{slide.feature}</strong><small>{slide.detail}</small></div>
          </div>
        </div>
      </div>
    </section>
  );
}
