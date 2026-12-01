import React, { useEffect, useRef } from 'react';

const COLORS = ['#fbbf24', '#f43f5e', '#38bdf8', '#a855f7', '#34d399', '#fef08a'];

export default function FireworksCanvas({ burstTrigger = 0, active = true }) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);

  const spawnBurst = (cx, cy, count = 42) => {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 1.6 + Math.random() * 4.5;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.015,
        size: 1.8 + Math.random() * 2.4,
        color,
      });
    }
  };

  useEffect(() => {
    if (!burstTrigger || !canvasRef.current) return;
    const w = canvasRef.current.width;
    const h = canvasRef.current.height;
    spawnBurst(w * 0.5, h * 0.3, 55);
    setTimeout(() => spawnBurst(w * 0.25, h * 0.24, 38), 220);
    setTimeout(() => spawnBurst(w * 0.75, h * 0.28, 38), 420);
  }, [burstTrigger]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId;
    let frame = 0;

    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Periodic ambient firework
      frame++;
      if (frame % 130 === 0 && particlesRef.current.length < 180) {
        spawnBurst(
          canvas.width * (0.15 + Math.random() * 0.7),
          canvas.height * (0.12 + Math.random() * 0.35),
          28
        );
      }

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045; // gravity
        p.vx *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          list.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      aria-hidden="true"
    />
  );
}
