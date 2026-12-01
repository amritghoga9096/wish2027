import React, { useState } from 'react';
import { Copy, Check, Share2, Globe2, PenLine, Plus, Trash2 } from 'lucide-react';
import { LANGUAGES, SHAYARI_ITEMS } from '../data/wishesData.js';
import { BRAND_CONFIG } from '../config/monetization.js';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'family', label: 'Family' },
  { id: 'friends', label: 'Friends' },
  { id: 'love', label: 'Love' },
  { id: 'funny', label: 'Funny' },
  { id: 'motivation', label: 'Motivation' },
  { id: 'attitude', label: 'Attitude' },
  { id: 'custom', label: 'My Wishes' },
];

export default function ShayariHub({
  lang,
  onChangeLang,
  shareUrl,
  adminCustomWishes = [],
  onShareWithPoster,
}) {
  const [category, setCategory] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const [showWriter, setShowWriter] = useState(false);
  const [draftWish, setDraftWish] = useState('');
  const [userWishes, setUserWishes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('wish2027_user_wishes') || '[]');
    } catch {
      return [];
    }
  });

  const handleAddUserWish = (e) => {
    e.preventDefault();
    const clean = draftWish.trim();
    if (!clean) return;
    const nextItem = {
      id: `user-${Date.now()}`,
      lang,
      category: 'custom',
      text: clean,
      isUserCreated: true,
    };
    const nextList = [nextItem, ...userWishes];
    setUserWishes(nextList);
    localStorage.setItem('wish2027_user_wishes', JSON.stringify(nextList));
    setDraftWish('');
    setShowWriter(false);
    setCategory('custom');
  };

  const handleDeleteUserWish = (id) => {
    const nextList = userWishes.filter((w) => w.id !== id);
    setUserWishes(nextList);
    localStorage.setItem('wish2027_user_wishes', JSON.stringify(nextList));
  };

  const combinedPool = [
    ...userWishes,
    ...(adminCustomWishes || []).map((w, idx) => ({
      id: w.id || `admin-w-${idx}`,
      lang: w.lang || lang,
      category: w.category || 'family',
      text: w.text,
    })),
    ...SHAYARI_ITEMS,
  ];

  const filtered = combinedPool.filter((item) => {
    if (category === 'custom') return item.isUserCreated;
    const langMatch = item.lang === lang || item.lang === 'all';
    const catMatch = category === 'all' || item.category === category;
    return langMatch && catMatch;
  });

  const displayItems =
    filtered.length > 0
      ? filtered
      : category === 'custom'
        ? []
        : combinedPool.filter((item) => item.lang === lang);

  const handleCopy = async (item) => {
    const textWithViralLink = `${item.text}\n\n🎁 Apna 2027 Surprise Gift dekho: ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(textWithViralLink);
    } catch {
      // ignore
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="luxury-glass rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-amber-300" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-amber-200">
                2027 Wishes & Shayari Hub
              </h2>
              <p className="text-[11px] text-amber-100/65">
                8 Indian Languages • Share with HD Card Image
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowWriter((v) => !v)}
            className="gold-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black text-slate-950"
          >
            <PenLine className="h-3.5 w-3.5" /> Write Wish
          </button>
        </div>

        {/* User Custom Wish Composer */}
        {showWriter && (
          <form
            onSubmit={handleAddUserWish}
            className="mb-3 space-y-2 rounded-2xl border border-amber-300/35 bg-black/50 p-3"
          >
            <textarea
              rows={3}
              maxLength={280}
              required
              value={draftWish}
              onChange={(e) => setDraftWish(e.target.value)}
              placeholder="Apni khud ki New Year 2027 shayari ya wish likhein..."
              className="w-full rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowWriter(false)}
                className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-bold text-amber-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gold-btn inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-[11px] font-black text-slate-950"
              >
                <Plus className="h-3.5 w-3.5" /> Save My Wish
              </button>
            </div>
          </form>
        )}

        {/* Language Pills */}
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onChangeLang(l.code)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                lang === l.code
                  ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/25'
                  : 'border border-white/15 bg-black/35 text-amber-100/80 hover:bg-white/10'
              }`}
            >
              {l.native}
            </button>
          ))}
        </div>

        {/* Category Filter */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 rounded-xl px-3 py-1 text-[11px] font-bold transition ${
                category === c.id
                  ? 'bg-rose-600 text-white'
                  : 'bg-white/5 text-amber-100/70 hover:bg-white/10'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Wishes List */}
      <div className="space-y-3">
        {displayItems.length === 0 ? (
          <div className="luxury-glass rounded-2xl p-6 text-center text-xs text-amber-100/65">
            Aapne abhi tak apni custom wish nahi likhi hai. Upar <strong>"Write Wish"</strong> dabakar apni shayari add karein!
          </div>
        ) : (
          displayItems.map((item) => (
            <div key={item.id} className="luxury-glass rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="inline-block rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {item.isUserCreated ? '✍️ My Custom Wish' : item.category}
                </span>
                {item.isUserCreated && (
                  <button
                    type="button"
                    onClick={() => handleDeleteUserWish(item.id)}
                    className="rounded-lg bg-rose-500/15 p-1 text-rose-300 hover:bg-rose-500/30"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <p className="mt-2.5 text-sm font-medium leading-relaxed text-amber-50">{item.text}</p>

              <div className="mt-3.5 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-black/40 py-2 text-[11px] font-bold text-amber-100 hover:bg-white/10"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onShareWithPoster?.(item.text, 'whatsapp')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#25D366] py-2 text-[11px] font-extrabold text-slate-950 hover:brightness-105"
                >
                  <Share2 className="h-3.5 w-3.5" /> WhatsApp
                </button>

                <button
                  type="button"
                  onClick={() => onShareWithPoster?.(item.text, 'native')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-fuchsia-300/40 bg-fuchsia-500/25 py-2 text-[11px] font-extrabold text-white hover:brightness-110"
                >
                  <Share2 className="h-3.5 w-3.5" /> Any App
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <p className="text-center text-[10px] text-amber-200/45">
        {BRAND_CONFIG.name} • Share wishes directly with your personalized HD 2027 Card!
      </p>
    </div>
  );
}
