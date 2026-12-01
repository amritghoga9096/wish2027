import React, { useState } from 'react';
import { Sparkles, Hand } from 'lucide-react';
import { GREETING_COPY, LANGUAGES } from '../data/wishesData.js';
import { VIBE_LIST, VIBES } from '../data/vibes.js';
import { BRAND_CONFIG } from '../config/monetization.js';
import { triggerHaptic } from '../utils/telegram.js';

export default function EnvelopeCurtain({
  senderName,
  lang,
  vibe,
  onChangeLang,
  onChangeVibe,
  onOpen,
}) {
  const copy = GREETING_COPY[lang] || GREETING_COPY.hinglish;
  const activeVibe = VIBES[vibe] || VIBES.genz;
  const [opening, setOpening] = useState(false);

  const handleOpenClick = () => {
    if (opening) return;
    setOpening(true);
    triggerHaptic('heavy');
    setTimeout(() => onOpen(), 450);
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col items-center justify-between overflow-y-auto bg-[#06020e]/70 px-4 py-5 text-center backdrop-blur-[4px] transition-all duration-500 ${
        opening ? 'scale-105 opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top: Brand Badge + Vibe Switcher (Gen-Z / Girls / Boys / Family) */}
      <div className="relative z-10 w-full max-w-md space-y-2.5">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-black/45 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-200 backdrop-blur-md">
          <Sparkles className="h-3 w-3 text-amber-300" />
          {BRAND_CONFIG.name} • {activeVibe.badge}
        </div>

        {/* Vibe Selector */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-1 backdrop-blur-md">
          {VIBE_LIST.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onChangeVibe(v.id);
              }}
              className={`rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                vibe === v.id
                  ? `${v.pillActive} shadow-md`
                  : 'text-amber-100/75 hover:bg-white/10'
              }`}
            >
              {v.emoji} {v.label}
            </button>
          ))}
        </div>

        {/* Quick Language Switcher */}
        <div className="flex flex-wrap justify-center gap-1">
          {LANGUAGES.slice(0, 6).map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onChangeLang(l.code);
              }}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                lang === l.code
                  ? 'bg-amber-300 text-slate-950'
                  : 'border border-white/15 bg-black/30 text-amber-100/80'
              }`}
            >
              {l.native}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Studio Generated Luxury Gift Box Asset */}
      <div className="relative z-10 my-4 flex w-full max-w-sm flex-col items-center">
        <p className="text-xs font-semibold text-amber-200/90">
          <span className="font-extrabold text-amber-300">{senderName}</span> {copy.envelopeTop}
        </p>
        <h1 className="mt-1 font-display text-3xl font-black leading-tight gold-shimmer-text">
          {copy.envelopeTitle}
        </h1>
        <p className="mt-1 text-[11px] font-medium text-amber-100/75">{activeVibe.tagline}</p>

        <button
          type="button"
          onClick={handleOpenClick}
          className={`group relative mt-5 flex h-56 w-56 items-center justify-center rounded-[2.2rem] border-2 bg-black/60 p-2 transition-transform duration-300 hover:scale-105 active:scale-95 animate-float ${activeVibe.accentBorder} ${activeVibe.accentGlow}`}
        >
          <img
            src="/assets/hero-gift-2027.webp"
            alt="Wish2027 Luxury Surprise Gift Box"
            className="h-full w-full rounded-[1.8rem] object-cover"
          />
          <span className="absolute -bottom-3 inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-slate-950/90 px-3.5 py-1 text-[11px] font-extrabold text-amber-200 shadow-lg">
            <Hand className="h-3.5 w-3.5 text-amber-300" /> Tap To Open
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenClick}
          disabled={opening}
          className="gold-btn mt-7 w-full rounded-2xl px-6 py-4 text-base font-black text-slate-950 transition active:scale-[0.98]"
        >
          {opening ? '✨ Opening Surprise...' : copy.tapPrompt}
        </button>

        <p className="mt-2.5 text-[11px] text-amber-100/65">
          🎰 Lucky Spin Wheel • 🔮 2027 Report Poster • 🎁 70% OFF Deals
        </p>
      </div>

      <div className="relative z-10 text-[10px] tracking-wide text-amber-200/45">
        Fast Mobile App • Made for India 🇮🇳 • {BRAND_CONFIG.domain}
      </div>
    </div>
  );
}
