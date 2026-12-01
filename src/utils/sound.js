let audioCtx = null;
let bgAudioEl = null;
let currentBgUrl = '';

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Plays Owner's Custom Audio (MP3/WAV/OGG from Admin Panel) if configured & enabled;
 * otherwise plays our lightweight built-in Web Audio festive chime!
 */
export function playCelebrationAudio(audioCfg, muted = false) {
  if (muted) return;

  if (audioCfg?.enabled && audioCfg?.url) {
    try {
      if (!bgAudioEl || currentBgUrl !== audioCfg.url) {
        if (bgAudioEl) {
          bgAudioEl.pause();
          bgAudioEl = null;
        }
        bgAudioEl = new Audio(audioCfg.url);
        bgAudioEl.loop = audioCfg.loop !== false;
        currentBgUrl = audioCfg.url;
      }
      bgAudioEl.volume = Math.min(1, Math.max(0.05, Number(audioCfg.volume ?? 0.45)));
      bgAudioEl.muted = false;
      bgAudioEl.play().catch(() => playFestiveChime(false));
      return;
    } catch {
      // Fallback to chime below
    }
  }

  playFestiveChime(false);
}

export function setBgAudioMuted(muted) {
  if (!bgAudioEl) return;
  bgAudioEl.muted = Boolean(muted);
  if (muted) {
    bgAudioEl.pause();
  } else {
    bgAudioEl.play().catch(() => {});
  }
}

export function playFestiveChime(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const notes = [
    { freq: 523.25, time: 0.0, dur: 0.22 },
    { freq: 659.25, time: 0.14, dur: 0.22 },
    { freq: 783.99, time: 0.28, dur: 0.24 },
    { freq: 987.77, time: 0.44, dur: 0.24 },
    { freq: 1046.5, time: 0.62, dur: 0.55 },
  ];

  const now = ctx.currentTime;
  notes.forEach(({ freq, time, dur }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + time);

    gain.gain.setValueAtTime(0.0001, now + time);
    gain.gain.exponentialRampToValueAtTime(0.14, now + time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + time + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + time);
    osc.stop(now + time + dur + 0.05);
  });
}

export function playRewardPop(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [587.33, 880, 1174.66];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + idx * 0.09);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.09);
    osc.stop(now + idx * 0.09 + 0.32);
  });
}

export function playTapSound(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(680, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}
