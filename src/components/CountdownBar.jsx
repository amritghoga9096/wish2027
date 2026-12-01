import React, { useEffect, useState } from 'react';
import { Sparkles, Clock } from 'lucide-react';
import { VIBES } from '../data/vibes.js';

// Exact IST timestamps for 2026 -> 2027 progress bar & live countdown
const YEAR_START_TS = new Date('2026-01-01T00:00:00+05:30').getTime();
const TARGET_TS = new Date('2027-01-01T00:00:00+05:30').getTime();

function getRemaining() {
  const now = Date.now();
  const diff = Math.max(0, TARGET_TS - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pct = Math.min(100, Math.max(0, ((now - YEAR_START_TS) / (TARGET_TS - YEAR_START_TS)) * 100));
  return { days, hours, mins, secs, pct: pct.toFixed(1), isNewYear: diff === 0 };
}

export default function CountdownBar({ vibe = 'genz' }) {
  const [time, setTime] = useState(getRemaining);
  const activeVibe = VIBES[vibe] || VIBES.genz;

  useEffect(() => {
    const id = setInterval(() => setTime(getRemaining()), 1000);
    return () => clearInterval(id);
  }, []);

  if (time.isNewYear) {
    return (
      <div className="luxury-card-gold flex items-center justify-center gap-2 rounded-3xl px-4 py-3.5 text-center font-display text-sm font-black tracking-widest gold-shimmer-text">
        <Sparkles className="h-4 w-4 text-amber-300" />
        HAPPY NEW YEAR 2027 IS HERE!
      </div>
    );
  }

  const units = [
    { label: 'DAYS', val: time.days },
    { label: 'HOURS', val: time.hours },
    { label: 'MINS', val: time.mins },
    { label: 'SECS', val: time.secs },
  ];

  return (
    <div className={`luxury-glass relative overflow-hidden rounded-3xl p-3.5 ${activeVibe.accentBorder}`}>
      {/* Header Row */}
      <div className="mb-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
          <Clock className="h-3 w-3" /> 2027 Countdown (IST)
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
          2026: {time.pct}% Done
        </span>
      </div>

      {/* 4 Luxury Jewel Flip-Style Digits */}
      <div className="grid grid-cols-4 gap-2">
        {units.map((u) => (
          <div
            key={u.label}
            className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-b from-white/[0.09] via-black/55 to-black/80 py-2.5 text-center shadow-inner"
          >
            {/* Subtle horizontal flip-clock crease line */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-black/50" />
            <span className="relative z-10 font-display text-2xl font-black leading-none gold-shimmer-text">
              {String(u.val).padStart(2, '0')}
            </span>
            <span className="relative z-10 mt-1 block text-[9px] font-extrabold tracking-[0.16em] text-amber-200/70">
              {u.label}
            </span>
          </div>
        ))}
      </div>

      {/* Sleek 2027 Loading Progress Bar */}
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${activeVibe.progressGrad} transition-all duration-700`}
          style={{ width: `${time.pct}%` }}
        />
      </div>
    </div>
  );
}
