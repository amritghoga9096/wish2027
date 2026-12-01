import React from 'react';
import { Send, Sparkles, Gift, Users } from 'lucide-react';
import { openTelegramLink, triggerHaptic } from '../utils/telegram.js';

export default function TelegramBonusCard({ serverConfig, isInsideTma }) {
  const botUsername =
    serverConfig?.telegram?.botUsername ||
    import.meta.env.VITE_TELEGRAM_BOT_USERNAME ||
    '';
  const channelUsername =
    serverConfig?.telegram?.channelUsername ||
    import.meta.env.VITE_TELEGRAM_CHANNEL_USERNAME ||
    '';

  const cleanChannel = channelUsername.replace(/^@/, '');
  const botUrl = botUsername
    ? `https://t.me/${botUsername}?start=web2027`
    : cleanChannel
      ? `https://t.me/${cleanChannel}`
      : '';

  const channelUrl = cleanChannel ? `https://t.me/${cleanChannel}` : botUrl;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-sky-400/35 bg-gradient-to-br from-sky-950/65 via-[#111532]/90 to-[#140726]/90 p-4 shadow-xl backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/30">
            <Send className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
              <Sparkles className="h-2.5 w-2.5" /> Telegram VIP Club
            </span>
            <h3 className="mt-0.5 font-display text-base font-extrabold text-white">
              Free 2027 HD Pack + Daily Loot Deals!
            </h3>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-sky-100/80">
        Hamara Official Telegram Bot & Channel join karein — har roz{' '}
        <strong className="text-amber-300">New Year 70–90% OFF Deals</strong>, bonus{' '}
        <strong className="text-sky-200">2027 HD Status Packs</strong> aur{' '}
        <strong className="text-emerald-300">3-Invite Free VIP Unlock</strong> seedha Telegram par payein!
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            if (botUrl) {
              openTelegramLink(botUrl);
            }
          }}
          disabled={!botUrl}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 px-3 py-2.5 text-xs font-black text-slate-950 shadow-md shadow-sky-500/25 transition hover:brightness-105 disabled:opacity-50"
        >
          <Gift className="h-3.5 w-3.5" />
          {botUrl ? 'Open 2027 Bot' : 'Bot Ready in Phase 3'}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            if (channelUrl) {
              openTelegramLink(channelUrl);
            }
          }}
          disabled={!channelUrl}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-400/15 px-3 py-2.5 text-xs font-extrabold text-sky-200 transition hover:bg-sky-400/25 disabled:opacity-50"
        >
          <Users className="h-3.5 w-3.5" />
          {cleanChannel ? `@${cleanChannel}` : 'Join Channel'}
        </button>
      </div>

      {isInsideTma && (
        <p className="mt-2 text-center text-[10px] font-semibold text-emerald-300/80">
          ⚡ Running inside Telegram Mini App — Haptics & Instant Sync Active!
        </p>
      )}
    </section>
  );
}
