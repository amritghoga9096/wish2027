import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, RotateCcw, ArrowRight } from 'lucide-react';

export default function ScratchCard({ fortune, onRevealed, onGoToPoster }) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const [scratchedPct, setScratchedPct] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const initFoil = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Metallic Gold Foil Gradient
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, '#d97706');
    grad.addColorStop(0.35, '#fde047');
    grad.addColorStop(0.7, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Subtle sparkle dots on foil
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 45; i++) {
      const x = ((i * 67) % rect.width);
      const y = ((i * 43) % rect.height);
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Prompt text on scratch layer
    ctx.fillStyle = '#451a03';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ YAHAN UNGLI SE SCRATCH KARO ✨', rect.width / 2, rect.height / 2 - 8);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('Apna 2027 Secret Blessing & Lucky Code Dekho!', rect.width / 2, rect.height / 2 + 18);

    setScratchedPct(0);
    setRevealed(false);
  };

  useEffect(() => {
    initFoil();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fortune?.luckyCode]);

  const checkProgress = () => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const step = 32; // sample every 8th pixel for speed
    const total = Math.floor(data.length / step);
    for (let i = 3; i < data.length; i += step) {
      if (data[i] < 128) cleared++;
    }
    const pct = Math.round((cleared / total) * 100);
    setScratchedPct(pct);

    if (pct >= 36 && !revealed) {
      setRevealed(true);
      onRevealed?.();
    }
  };

  const scratchAt = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const x = (clientX - rect.left) * dpr;
    const y = (clientY - rect.top) * dpr;

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerDown = (e) => {
    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scratchAt(e.clientX, e.clientY);
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current) return;
    scratchAt(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    checkProgress();
  };

  return (
    <div className="rounded-3xl border border-amber-400/35 bg-gradient-to-b from-amber-500/15 to-purple-950/60 p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-amber-200">
            2027 Lucky Scratch Card
          </h3>
        </div>
        {revealed ? (
          <button
            type="button"
            onClick={initFoil}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" /> Replay
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setRevealed(true);
              onRevealed?.();
            }}
            className="text-[11px] font-semibold text-amber-300/80 underline underline-offset-2"
          >
            Instant Reveal
          </button>
        )}
      </div>

      {/* Scratch Stage */}
      <div className="relative h-44 w-full overflow-hidden rounded-2xl border-2 border-amber-300/40 bg-gradient-to-br from-[#1d0833] via-[#310a3f] to-[#190524]">
        {/* Hidden Prize / Blessing Layer */}
        <div className="flex h-full flex-col items-center justify-center px-4 text-center">
          <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-0.5 text-[11px] font-extrabold text-amber-300">
            {fortune.scratch.badge}
          </span>
          <h4 className="mt-2 font-display text-lg font-extrabold leading-snug text-white">
            {fortune.scratch.title}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
            {fortune.scratch.subtitle}
          </p>
          <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg bg-black/40 px-3 py-1 text-[11px] font-bold text-amber-300">
            Lucky Code: <span className="font-mono text-white">{fortune.luckyCode}</span> • Luck Score:{' '}
            <span className="text-emerald-300">{fortune.overallScore}%</span>
          </div>
        </div>

        {/* Interactive Gold Foil Overlay */}
        {!revealed && (
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="absolute inset-0 h-full w-full cursor-pointer touch-none"
          />
        )}
      </div>

      {revealed ? (
        <button
          type="button"
          onClick={onGoToPoster}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-400 py-3 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/25 transition hover:brightness-105"
        >
          Apna 2027 HD Status Poster Download Karo <ArrowRight className="h-4 w-4" />
        </button>
      ) : (
        <p className="mt-2 text-center text-[11px] text-amber-200/70">
          Scratch Progress: <span className="font-bold text-amber-300">{Math.min(100, scratchedPct * 2)}%</span> — Ungli se foil hatayein!
        </p>
      )}
    </div>
  );
}
