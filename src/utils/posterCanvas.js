import { BRAND_CONFIG } from '../config/monetization.js';

export const POSTER_THEMES = {
  midnight: {
    id: 'midnight',
    name: 'Royal Midnight',
    vipOnly: false,
    bgStops: ['#0d0521', '#220a3d', '#0b0518'],
    accent: '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.22)',
    cardBg: 'rgba(255, 255, 255, 0.06)',
    border: '#f59e0b',
  },
  gold: {
    id: 'gold',
    name: 'VIP Gold Foil',
    vipOnly: true,
    bgStops: ['#1c1104', '#4a2b07', '#140c02'],
    accent: '#fde047',
    accentSoft: 'rgba(253, 224, 71, 0.26)',
    cardBg: 'rgba(254, 240, 138, 0.09)',
    border: '#fde047',
  },
  crimson: {
    id: 'crimson',
    name: 'VIP Royal Crimson',
    vipOnly: true,
    bgStops: ['#28040e', '#5e0a23', '#190309'],
    accent: '#fcd34d',
    accentSoft: 'rgba(252, 211, 77, 0.25)',
    cardBg: 'rgba(255, 255, 255, 0.07)',
    border: '#fbbf24',
  },
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, currY);
      line = words[i] + ' ';
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currY);
  return currY;
}

/**
 * Draws a crisp 1080x1920 HD Instagram Story / WhatsApp Status Poster on Canvas
 */
export async function renderFortunePoster(canvas, { fortune, themeId = 'midnight', isVip = false, photoDataUrl = null }) {
  if (!canvas || !fortune) return;
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const theme = POSTER_THEMES[themeId] || POSTER_THEMES.midnight;

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, theme.bgStops[0]);
  grad.addColorStop(0.5, theme.bgStops[1]);
  grad.addColorStop(1, theme.bgStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 2. Decorative glow orbs
  const orb1 = ctx.createRadialGradient(200, 260, 20, 200, 260, 420);
  orb1.addColorStop(0, theme.accentSoft);
  orb1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(900, 1550, 20, 900, 1550, 460);
  orb2.addColorStop(0, theme.accentSoft);
  orb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  // 3. Sparkle stars
  ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197) % (W - 120)) + 60;
    const sy = ((i * 313) % (H - 120)) + 60;
    const r = (i % 3) + 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Outer Royal Frame
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = isVip ? 8 : 4;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 48);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 36);
  ctx.stroke();

  // 5. Top Pill Badge
  drawRoundedRect(ctx, 290, 108, 500, 68, 34);
  ctx.fillStyle = theme.accentSoft;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isVip ? '👑 VIP 2027 REPORT CARD 👑' : '✨ MERA 2027 REPORT CARD ✨', W / 2, 152);

  // 6. Optional VIP Photo OR Giant 2027 Emblem
  let cursorY = 260;
  if (photoDataUrl && isVip) {
    try {
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = photoDataUrl;
      });
      const radius = 110;
      const cx = W / 2;
      const cy = 315;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const scale = Math.max((radius * 2) / img.width, (radius * 2) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 8;
      ctx.stroke();
      cursorY = 505;
    } catch {
      cursorY = 300;
    }
  } else {
    const yearGrad = ctx.createLinearGradient(240, 220, 840, 410);
    yearGrad.addColorStop(0, '#fef9c3');
    yearGrad.addColorStop(0.5, '#fbbf24');
    yearGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = yearGrad;
    ctx.font = '900 185px Georgia, serif';
    ctx.fillText('2027', W / 2, 380);
    cursorY = 470;
  }

  // 7. User Name & Birth Month
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText(fortune.name.toUpperCase(), W / 2, cursorY);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 32px system-ui, sans-serif';
  ctx.fillText(`${fortune.birthMonth} Born • Overall 2027 Luck: ${fortune.overallScore}%`, W / 2, cursorY + 56);

  // 8. Headline Box
  const headY = cursorY + 95;
  drawRoundedRect(ctx, 100, headY, W - 200, 128, 28);
  ctx.fillStyle = theme.cardBg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 38px system-ui, sans-serif';
  wrapText(ctx, fortune.headline, W / 2, headY + 58, W - 260, 48);

  // 9. 4 Score Progress Bars
  const barsStartY = headY + 185;
  const metrics = [
    { label: '💰 Paisa & Growth', val: fortune.moneyScore, color: '#fbbf24' },
    { label: '🚀 Career & Success', val: fortune.careerScore, color: '#38bdf8' },
    { label: '❤️ Love & Family', val: fortune.loveScore, color: '#fb7185' },
    { label: '🍀 Luck & Blessings', val: fortune.luckScore, color: '#34d399' },
  ];

  metrics.forEach((m, idx) => {
    const y = barsStartY + idx * 125;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fffbeb';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText(m.label, 110, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = m.color;
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText(`${m.val}%`, W - 110, y);

    // Track
    drawRoundedRect(ctx, 110, y + 22, W - 220, 32, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();

    // Fill
    const fillW = Math.max(40, ((W - 220) * m.val) / 100);
    drawRoundedRect(ctx, 110, y + 22, fillW, 32, 16);
    ctx.fillStyle = m.color;
    ctx.fill();
  });

  // 10. 3 Lucky Stat Pills
  const pillsY = barsStartY + 530;
  const stats = [
    { k: 'LUCKY NO.', v: `#${fortune.luckyNumber}` },
    { k: 'LUCKY MONTH', v: fortune.luckyMonth.slice(0, 3).toUpperCase() },
    { k: 'LUCKY COLOR', v: fortune.luckyColor.split(' ')[0] },
  ];
  const cardW = 266;
  const gap = 31;
  stats.forEach((st, i) => {
    const px = 110 + i * (cardW + gap);
    drawRoundedRect(ctx, px, pillsY, cardW, 146, 26);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(st.k, px + cardW / 2, pillsY + 52);

    ctx.fillStyle = '#fef08a';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(st.v, px + cardW / 2, pillsY + 110);
  });

  // 11. 2027 Mantra
  const mantraY = pillsY + 215;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('2027 POWER MANTRA', W / 2, mantraY);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 36px Georgia, serif';
  wrapText(ctx, `"${fortune.mantra}"`, W / 2, mantraY + 54, W - 200, 48);

  // 12. Footer Watermark (Free) vs VIP Clean Seal
  ctx.textAlign = 'center';
  if (!isVip) {
    drawRoundedRect(ctx, 210, H - 185, W - 420, 74, 37);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(`Apna 2027 Card Banao → ${BRAND_CONFIG.domain}`, W / 2, H - 138);
  } else {
    ctx.fillStyle = '#fde047';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('✨ HAPPY NEW YEAR 2027 • VIP GOLD EDITION ✨', W / 2, H - 135);
  }
}
