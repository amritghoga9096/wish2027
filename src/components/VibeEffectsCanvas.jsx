import React, { useEffect, useRef } from 'react';
import { VIBES } from '../data/vibes.js';

/**
 * ============================================================================
 * ULTRA-FAST 60FPS 2D CANVAS VIBE ANIMATION ENGINE (Zero WebGL, Zero Lag!)
 * ============================================================================
 * Distinct bespoke particle animations per persona:
 * - girls : Floating glowing hearts, rose-gold petals & soft champagne sparkles
 * - boys  : Rising molten-gold embers, bold streaks & royal firework sparks
 * - genz  : Electric neon confetti rectangles, cyber stars & kinetic bursts
 * - royal : Classic festive Indian gold & crimson fireworks
 */
export default function VibeEffectsCanvas({ vibe = 'genz', burstTrigger = 0 }) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const ambientRef = useRef([]);
  const vibeRef = useRef(vibe);

  useEffect(() => {
    vibeRef.current = vibe;
  }, [vibe]);

  const spawnBurst = (cx, cy, count = 42) => {
    const activeVibe = VIBES[vibeRef.current] || VIBES.genz;
    const colors = activeVibe.particleColors;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 1.8 + Math.random() * 4.8;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 4,
        alpha: 1,
        decay: 0.015 + Math.random() * 0.014,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        shape:
          vibeRef.current === 'girls'
            ? i % 2 === 0
              ? 'heart'
              : 'sparkle'
            : vibeRef.current === 'genz'
              ? i % 2 === 0
                ? 'confetti'
                : 'star'
              : 'spark',
      });
    }
  };

  useEffect(() => {
    if (!burstTrigger || !canvasRef.current) return;
    const w = canvasRef.current.width;
    const h = canvasRef.current.height;
    spawnBurst(w * 0.5, h * 0.28, 48);
    setTimeout(() => spawnBurst(w * 0.24, h * 0.22, 30), 200);
    setTimeout(() => spawnBurst(w * 0.76, h * 0.26, 30), 380);
  }, [burstTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed gentle ambient vibe particles
    const seedAmbient = () => {
      const list = [];
      const activeVibe = VIBES[vibeRef.current] || VIBES.genz;
      const colors = activeVibe.particleColors;
      for (let i = 0; i < 28; i++) {
        list.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.5,
          vy: vibeRef.current === 'boys' ? -(0.6 + Math.random() * 1.1) : 0.35 + Math.random() * 0.7,
          size: 3 + Math.random() * 4.5,
          alpha: 0.22 + Math.random() * 0.45,
          color: colors[i % colors.length],
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
        });
      }
      ambientRef.current = list;
    };
    seedAmbient();

    const drawHeart = (x, y, size) => {
      ctx.beginPath();
      const s = size * 0.65;
      ctx.moveTo(x, y + s * 0.4);
      ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 1.2, y + s * 0.8, x, y + s * 1.6);
      ctx.bezierCurveTo(x + s * 1.2, y + s * 0.8, x + s, y - s * 0.4, x, y + s * 0.4);
      ctx.fill();
    };

    const drawStar = (x, y, size) => {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(x + Math.cos(a) * size * 1.3, y + Math.sin(a) * size * 1.3);
        ctx.lineTo(
          x + Math.cos(a + Math.PI / 4) * size * 0.45,
          y + Math.sin(a + Math.PI / 4) * size * 0.45
        );
      }
      ctx.closePath();
      ctx.fill();
    };

    let rafId;
    let frame = 0;

    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      frame++;

      const currentVibe = vibeRef.current;
      const palette = (VIBES[currentVibe] || VIBES.genz).particleColors;

      // Ambient particles tailored to active Vibe
      ambientRef.current.forEach((p, idx) => {
        p.x += p.vx + Math.sin(frame * 0.02 + idx) * 0.25;
        p.y += currentVibe === 'boys' ? -Math.abs(p.vy) : Math.abs(p.vy);
        p.rot += p.rotSpeed;

        if (p.y < -20) {
          p.y = canvas.height + 15;
          p.x = Math.random() * canvas.width;
          p.color = palette[idx % palette.length];
        } else if (p.y > canvas.height + 20) {
          p.y = -15;
          p.x = Math.random() * canvas.width;
          p.color = palette[idx % palette.length];
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (currentVibe === 'girls') {
          if (idx % 2 === 0) drawHeart(p.x, p.y, p.size);
          else drawStar(p.x, p.y, p.size * 0.8);
        } else if (currentVibe === 'genz') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
        } else if (currentVibe === 'boys') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawStar(p.x, p.y, p.size * 0.75);
        }
        ctx.restore();
      });

      // Periodic gentle celebration burst
      if (frame % 180 === 0 && particlesRef.current.length < 120) {
        spawnBurst(
          canvas.width * (0.2 + Math.random() * 0.6),
          canvas.height * (0.14 + Math.random() * 0.28),
          26
        );
      }

      // Burst particles
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.055;
        p.vx *= 0.985;
        p.rotation += p.rotSpeed;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          list.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.shape === 'heart') {
          drawHeart(p.x, p.y, p.size);
        } else if (p.shape === 'confetti') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else if (p.shape === 'star' || p.shape === 'sparkle') {
          drawStar(p.x, p.y, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      aria-hidden="true"
    />
  );
}
