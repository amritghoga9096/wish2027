import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Crown,
  Gift,
  Sparkles,
  Image as ImageIcon,
  MessageSquareHeart,
  ShoppingBag,
  Share2,
  Copy,
  Check,
  Send,
  RotateCw,
  Wand2,
} from 'lucide-react';
import VibeEffectsCanvas from './components/VibeEffectsCanvas.jsx';
import EnvelopeCurtain from './components/EnvelopeCurtain.jsx';

const WebGL3DScene = lazy(() => import('./components/WebGL3DScene.jsx'));
import AppOpenAdModal from './components/AppOpenAdModal.jsx';
import CountdownBar from './components/CountdownBar.jsx';
import ScratchCard from './components/ScratchCard.jsx';
import LuckySpinWheel from './components/LuckySpinWheel.jsx';
import FortunePosterMaker from './components/FortunePosterMaker.jsx';
import ShayariHub from './components/ShayariHub.jsx';
import DealsAndVip from './components/DealsAndVip.jsx';
import PaymentModal from './components/PaymentModal.jsx';
import AdminPanelPage from './components/AdminPanelPage.jsx';
import AdSlot from './components/AdSlot.jsx';
import {
  LANGUAGES,
  GREETING_COPY,
  generateFortune2027,
  sanitizeName,
} from './data/wishesData.js';
import { VIBES, VIBE_LIST } from './data/vibes.js';
import { BRAND_CONFIG } from './config/monetization.js';
import {
  playCelebrationAudio,
  setBgAudioMuted,
  playRewardPop,
  playTapSound,
} from './utils/sound.js';
import {
  buildSweetNewYearMessage,
  sharePosterAndLinkOnWhatsApp,
} from './utils/whatsappShare.js';
import {
  initTelegramMiniApp,
  isInsideTelegram,
  getTelegramInitData,
  openTelegramLink,
  triggerHaptic,
} from './utils/telegram.js';

export default function App() {
  const isAdminRoute = () =>
    window.location.pathname.startsWith('/admin') ||
    new URLSearchParams(window.location.search).get('page') === 'admin';

  const [adminMode, setAdminMode] = useState(isAdminRoute);

  const initialParams = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    return {
      from: sanitizeName(p.get('n') || p.get('from') || ''),
      lang: p.get('lang') || 'hinglish',
      tab: p.get('tab') || 'gift',
      vibe: p.get('vibe') || localStorage.getItem('wish2027_vibe') || 'genz',
    };
  }, []);

  const [vibe, setVibe] = useState(initialParams.vibe);
  const [opened, setOpened] = useState(false);
  const [appOpenAdDismissed, setAppOpenAdDismissed] = useState(false);
  const [activeTab, setActiveTab] = useState(initialParams.tab);
  const [lang, setLang] = useState(
    LANGUAGES.some((l) => l.code === initialParams.lang) ? initialParams.lang : 'hinglish'
  );

  const [senderName] = useState(initialParams.from || 'Your Best Friend');
  const [myName, setMyName] = useState(() => localStorage.getItem('wish2027_my_name') || '');
  const [birthMonth, setBirthMonth] = useState(
    () => localStorage.getItem('wish2027_birth_month') || 'January'
  );
  const [muted, setMuted] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const [isVip, setIsVip] = useState(() => localStorage.getItem('wish2027_vip') === '1');
  const [sharesDone, setSharesDone] = useState(
    () => Number(localStorage.getItem('wish2027_shares') || '0')
  );
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [serverConfig, setServerConfig] = useState(null);
  const [cmsData, setCmsData] = useState(null);
  const [tgInfo, setTgInfo] = useState({
    isTelegram: false,
    user: null,
    startParam: '',
    initData: '',
  });

  const injectedHeadRef = useRef('');

  const activeVibeObj = VIBES[vibe] || VIBES.genz;

  const flashToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  };

  useEffect(() => {
    const onPop = () => setAdminMode(isAdminRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const user = initTelegramMiniApp();
    const startParam = window?.Telegram?.WebApp?.initDataUnsafe?.start_param || '';
    const initData = getTelegramInitData();

    setTgInfo({
      isTelegram: isInsideTelegram(),
      user,
      startParam,
      initData,
    });

    if (user?.firstName && !localStorage.getItem('wish2027_my_name')) {
      setMyName(user.firstName);
    }

    if (startParam && startParam.startsWith('from_')) {
      const fromBot = sanitizeName(startParam.replace('from_', '').replace(/_/g, ' '));
      if (fromBot) flashToast(`🎁 ${fromBot} ne aapko 2027 Gift bheja hai!`);
    }
  }, []);

  // Server se VIP status sync (Telegram user):
  // Agar is Telegram account par server VIP hai (payment/referral/spin se),
  // to naye device par bhi VIP milega — sirf localStorage ke bharose nahi.
  useEffect(() => {
    if (!tgInfo.initData || !tgInfo.user?.id) return;

    let cancelled = false;

    fetch(`/api/telegram/user/${tgInfo.user.id}`, {
      headers: { 'x-telegram-init-data': tgInfo.initData },
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.found && data.isVip) {
          localStorage.setItem('wish2027_vip', '1');
          setIsVip(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [tgInfo.initData, tgInfo.user?.id]);

  // Server se VIP status sync (browser guest order):
  // Pichla guest order PAID ho gaya hai to is browser me VIP unlock karo.
  useEffect(() => {
    let stored = null;

    try {
      const raw = localStorage.getItem('wish2027_guest_order');
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      stored = null;
    }

    if (!stored?.orderId || !stored?.token) return;

    let cancelled = false;

    fetch(`/api/payment/status/${stored.orderId}`, {
      headers: { 'x-guest-order-token': stored.token },
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.success && data.vipUnlocked) {
          localStorage.setItem('wish2027_vip', '1');
          setIsVip(true);
          localStorage.removeItem('wish2027_guest_order');
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    fetch('/api/config/public')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          setServerConfig(data);
          if (data.cms) setCmsData(data.cms);
        }
      })
      .catch(() => {});
  }, []);

  // Inject Live Global Ad Network <head> Script from Admin CMS (Adsterra Social Bar / AdSense / Monetag)
  useEffect(() => {
    if (isVip) return;
    const rawHead = cmsData?.adNetworks?.headScript?.trim();
    if (!rawHead || rawHead === injectedHeadRef.current) return;
    injectedHeadRef.current = rawHead;

    const temp = document.createElement('div');
    temp.innerHTML = rawHead;
    Array.from(temp.childNodes).forEach((node) => {
      if (node.nodeName === 'SCRIPT') {
        const s = document.createElement('script');
        Array.from(node.attributes).forEach((a) => s.setAttribute(a.name, a.value));
        s.textContent = node.textContent;
        document.head.appendChild(s);
      }
    });
  }, [cmsData?.adNetworks?.headScript, isVip]);

  // Sync mute button with background custom audio
  useEffect(() => {
    setBgAudioMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (myName) localStorage.setItem('wish2027_my_name', myName);
  }, [myName]);

  useEffect(() => {
    localStorage.setItem('wish2027_birth_month', birthMonth);
  }, [birthMonth]);

  useEffect(() => {
    localStorage.setItem('wish2027_vibe', vibe);
  }, [vibe]);

  const greeting = GREETING_COPY[lang] || GREETING_COPY.hinglish;
  const fortune = useMemo(
    () => generateFortune2027(myName || senderName || 'Champion', birthMonth),
    [myName, senderName, birthMonth]
  );

  const vipPrice = cmsData?.vip?.price ?? serverConfig?.vipPack?.price ?? BRAND_CONFIG.defaultVipPrice;
  const sharesRequired = Number(
    cmsData?.vip?.sharesForFreeVip ?? BRAND_CONFIG.sharesRequiredForFreeVip
  );

  const personalizedUrl = useMemo(() => {
    const base = `${window.location.origin}/`;
    const clean = sanitizeName(myName);
    const params = new URLSearchParams();
    if (clean) params.set('n', clean);
    if (lang !== 'hinglish') params.set('lang', lang);
    if (vibe !== 'genz') params.set('vibe', vibe);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }, [myName, lang, vibe]);

  const handleOpenGift = () => {
    setOpened(true);
    setBurstTrigger((v) => v + 1);
    triggerHaptic('success');
    playCelebrationAudio(cmsData?.audio, muted);
  };

  const unlockVip = (sourceLabel) => {
    setIsVip(true);
    localStorage.setItem('wish2027_vip', '1');
    setBurstTrigger((v) => v + 1);
    playRewardPop(muted);
    triggerHaptic('success');
    flashToast(`👑 VIP Gold 2027 Pack Unlocked! (${sourceLabel})`);
  };

  // Share BOTH Generated 2027 HD Poster Card Image + Pyaara New Year Message + Personal Link!
  const handleUniversalShare = async ({
    customWishText = '',
    canvas = null,
    platform = 'whatsapp',
  } = {}) => {
    const shareName = sanitizeName(myName) || 'Aapke Dost';
    triggerHaptic('medium');

    const result = await sharePosterAndLinkOnWhatsApp({
      canvas,
      fortune,
      isVip,
      lang,
      senderName: shareName,
      customWishText,
      shareUrl: personalizedUrl,
      title: `✨ Happy New Year 2027 Gift from ${shareName}`,
      platform,
    });

    if (result?.method === 'desktop-download+whatsapp') {
      flashToast('🖼️ HD Card download + Pyaara Msg copy ho gaya! WhatsApp mein card attach karke bhejein!');
    } else if (result?.method === 'desktop-download+telegram') {
      flashToast('🖼️ HD Card download + Telegram open ho gaya! Pyaara Msg & Link ready hai!');
    } else if (result?.method === 'desktop-download+copied') {
      flashToast('🖼️ HD Card download + Pyaara Msg & Link copy ho gaya — Instagram/Snapchat par share karein!');
    }

    if (result?.shared) {
      const nextShares = sharesDone + 1;
      setSharesDone(nextShares);
      localStorage.setItem('wish2027_shares', String(nextShares));
      if (!isVip && nextShares >= sharesRequired) {
        unlockVip(`${sharesRequired} Friends Shared — FREE VIP`);
      }
    }

    // Caller (jaise Lucky Spin) ko pata chale ki share asal me hua ya nahi.
    return result;
  };

  const handleCopySweetMsgAndLink = async () => {
    const shareName = sanitizeName(myName) || 'Aapke Dost';
    const sweetMsg = buildSweetNewYearMessage({
      senderName: shareName,
      lang,
      shareUrl: personalizedUrl,
    });
    try {
      await navigator.clipboard.writeText(sweetMsg);
      setCopiedLink(true);
      playTapSound(muted);
      flashToast('💖 Pyaara New Year Msg + Aapka Link copy ho gaya!');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      flashToast('Copy failed — please copy manually.');
    }
  };

  const handleTabSwitch = (tabId) => {
    setActiveTab(tabId);
    playTapSound(muted);
    triggerHaptic('light');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (adminMode) {
    return (
      <AdminPanelPage
        onCmsUpdated={(updatedCms) => {
          setCmsData(updatedCms);
          setServerConfig((prev) =>
            prev
              ? {
                  ...prev,
                  cms: updatedCms,
                  vipPack: { ...prev.vipPack, price: updatedCms.vip?.price ?? prev.vipPack?.price },
                  monetization: {
                    ...prev.monetization,
                    smartlinkUrl: updatedCms.adNetworks?.smartlinkUrl || '',
                    adsgramBlockId: updatedCms.adNetworks?.adsgramBlockId || '',
                    monetagTmaZone: updatedCms.adNetworks?.monetagTmaZone || '',
                  },
                }
              : prev
          );
        }}
        onExitAdmin={() => {
          window.history.pushState({}, '', '/');
          setAdminMode(false);
        }}
      />
    );
  }

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden pb-24 text-amber-50 transition-colors duration-500 ${activeVibeObj.bgGradient}`}
    >
      {/* Ultra-Premium Mobile-First Three.js WebGL 3D Stage */}
      <Suspense fallback={null}>
        <WebGL3DScene vibe={vibe} burstTrigger={burstTrigger} />
      </Suspense>

      {/* Subtle 2D Accent Sparkle & Celebration Particles */}
      <VibeEffectsCanvas vibe={vibe} burstTrigger={burstTrigger} />

      {/* App-Open Custom Ad Overlay */}
      <AppOpenAdModal
        open={!appOpenAdDismissed && Boolean(cmsData)}
        isVip={isVip}
        cmsAdConfig={cmsData?.appOpenAd}
        onClose={() => setAppOpenAdDismissed(true)}
        onGoVip={() => setPaymentModalOpen(true)}
      />

      {/* Gift Envelope Opening Curtain */}
      {!opened && (
        <EnvelopeCurtain
          senderName={senderName}
          lang={lang}
          vibe={vibe}
          onChangeLang={(code) => {
            setLang(code);
            playTapSound(muted);
          }}
          onChangeVibe={(vId) => {
            setVibe(vId);
            playTapSound(muted);
          }}
          onOpen={handleOpenGift}
        />
      )}

      {/* Floating Toast */}
      {toastMsg && (
        <div className="fixed left-1/2 top-4 z-50 w-[92%] max-w-sm -translate-x-1/2 rounded-2xl border border-amber-300/60 bg-slate-950/95 px-4 py-3 text-center text-xs font-extrabold text-amber-200 shadow-2xl backdrop-blur-md">
          {toastMsg}
        </div>
      )}

      {/* Mobile-First App Shell */}
      <main className="relative z-10 mx-auto max-w-[460px] px-3.5 pt-3">
        {/* Clean Minimal App Header */}
        <header className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img
              src="/assets/hero-gift-2027.webp"
              alt="Wish2027"
              className="h-9 w-9 rounded-xl border border-amber-300/45 object-cover shadow"
            />
            <div>
              <h1 className="font-display text-base font-black leading-none gold-shimmer-text">
                {BRAND_CONFIG.name}
              </h1>
              <p className="mt-0.5 text-[10px] font-semibold text-amber-200/65">
                {activeVibeObj.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isVip ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 px-2.5 py-1 text-[10px] font-black text-amber-200">
                <Crown className="h-3 w-3" /> VIP
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="gold-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-black text-slate-950"
              >
                <Crown className="h-3 w-3" /> VIP ₹{vipPrice}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="rounded-full border border-white/15 bg-black/45 p-2 text-amber-200"
              aria-label="Toggle Sound"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        {/* Vibe Selector Pill Strip */}
        <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="flex shrink-0 items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-200/60">
            <Wand2 className="h-3 w-3" /> Vibe:
          </span>
          {VIBE_LIST.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setVibe(v.id);
                setBurstTrigger((b) => b + 1);
                playTapSound(muted);
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                vibe === v.id
                  ? `${v.pillActive} border-transparent`
                  : 'border-white/10 bg-black/35 text-amber-100/70'
              }`}
            >
              {v.emoji} {v.label}
            </button>
          ))}
        </div>

        {/* Live IST Countdown */}
        <div className="mb-3">
          <CountdownBar vibe={vibe} />
        </div>

        {/* Top Real Ad Network / Smartlink Slot */}
        <AdSlot
          slotKey="topBanner"
          isVip={isVip}
          cmsAdNetworks={cmsData?.adNetworks}
          className="mb-3"
        />

        {/* ===================== TAB 1: GIFT HOME ===================== */}
        {activeTab === 'gift' && (
          <div className="space-y-4">
            <section className="luxury-card-gold rounded-3xl p-4 text-center">
              <div className="mb-2.5 flex flex-wrap justify-center gap-1">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setLang(l.code);
                      playTapSound(muted);
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                      lang === l.code
                        ? 'gold-btn text-slate-950'
                        : 'border border-white/10 bg-black/40 text-amber-100/70'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <p className="text-[11px] font-bold text-amber-200/75">
                🎁 Special 2027 Gift From{' '}
                <span className="font-black text-amber-300">{senderName}</span>
              </p>

              <h2 className="mt-1 font-display text-3xl font-black leading-tight gold-shimmer-text">
                {greeting.happyNewYear}
              </h2>

              <p className="mt-2 font-serif-lux text-base italic leading-relaxed text-amber-50/90">
                “{greeting.subGreeting}”
              </p>

              {/* Quick Create Your Own Name Link + Multi-Platform Card + Pyaara Msg Share */}
              <div className="mt-4 rounded-2xl border border-amber-400/25 bg-black/45 p-3 text-left">
                <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-amber-300">
                  Apna Naam Likhein — Card + Pyaara Msg + Link Bhejein 💖
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={myName}
                    onChange={(e) => setMyName(e.target.value)}
                    placeholder="Apna naam (e.g. Rohan / Priya)"
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-xs font-semibold text-white placeholder:text-amber-100/35 focus:border-amber-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopySweetMsgAndLink}
                    className="shrink-0 rounded-xl border border-amber-400/30 bg-amber-400/15 px-3 text-amber-200"
                    aria-label="Copy Pyaara Message & Link"
                    title="Copy Pyaara Msg + Link"
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUniversalShare({ platform: 'whatsapp' })}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-xs font-black text-slate-950 shadow-md transition active:scale-[0.98]"
                  >
                    <Share2 className="h-3.5 w-3.5" /> WhatsApp + Card
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUniversalShare({ platform: 'native' })}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-fuchsia-500/30 to-sky-500/30 py-2.5 text-xs font-black text-white shadow-md transition active:scale-[0.98]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Insta / Any App
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUniversalShare({ platform: 'telegram' })}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-400 py-2 text-[11px] font-black text-slate-950 transition active:scale-[0.98]"
                  >
                    <Send className="h-3.5 w-3.5" /> Telegram + Card
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('spin')}
                    className="gold-btn flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-black text-slate-950 transition active:scale-[0.98]"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Play Lucky Spin
                  </button>
                </div>
              </div>
            </section>

            {/* Interactive Scratch Card */}
            <ScratchCard
              fortune={fortune}
              muted={muted}
              onRevealed={() => {
                setBurstTrigger((b) => b + 1);
                triggerHaptic('success');
              }}
              onGoToPoster={() => handleTabSwitch('poster')}
            />

            {/* Mid-Page Real Ad Network Slot */}
            <AdSlot
              slotKey="afterScratchBanner"
              isVip={isVip}
              cmsAdNetworks={cmsData?.adNetworks}
            />

            {/* Official Telegram Channel CTA */}
            {serverConfig?.telegram?.channelUrl && (
              <div className="luxury-glass flex items-center justify-between gap-3 rounded-2xl p-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                    <Send className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-white">Join Official 2027 Channel</p>
                    <p className="text-[10px] text-sky-200/75">
                      Daily Loot Deals, Prize Claims & Free VIP Drops
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTelegramLink(serverConfig.telegram.channelUrl)}
                  className="shrink-0 rounded-xl bg-sky-400 px-3 py-2 text-[11px] font-black text-slate-950"
                >
                  Join
                </button>
              </div>
            )}
          </div>
        )}

        {/* ===================== TAB 2: LUCKY SPIN WHEEL ===================== */}
        {activeTab === 'spin' && (
          <div className="space-y-4">
            <LuckySpinWheel
              rewards={cmsData?.spinRewards}
              serverConfig={serverConfig}
              playerName={myName || senderName}
              telegramId={tgInfo.user?.id ? String(tgInfo.user.id) : ''}
              telegramInitData={tgInfo.initData}
              muted={muted}
              fortuneCode={fortune.luckyCode}
              onWinVip={(label) => unlockVip(label)}
              onGoToDeals={() => handleTabSwitch('deals')}
              onGoToPoster={() => handleTabSwitch('poster')}
              onShareForSpin={() => handleUniversalShare({ platform: 'whatsapp' })}
              onFireworks={() => setBurstTrigger((b) => b + 1)}
            />
            <AdSlot slotKey="inFeedNative" isVip={isVip} cmsAdNetworks={cmsData?.adNetworks} />
          </div>
        )}

        {/* ===================== TAB 3: 2027 HD POSTER ===================== */}
        {activeTab === 'poster' && (
          <div className="space-y-4">
            <FortunePosterMaker
              userName={myName}
              setUserName={setMyName}
              birthMonth={birthMonth}
              setBirthMonth={setBirthMonth}
              isVip={isVip}
              vipPrice={vipPrice}
              serverConfig={serverConfig}
              onOpenVipModal={() => setPaymentModalOpen(true)}
              onWhatsAppShare={(canvasEl, platform = 'whatsapp') =>
                handleUniversalShare({ canvas: canvasEl, platform })
              }
              onRewardUnlocked={() => unlockVip('Rewarded Video Ad')}
            />
            <AdSlot slotKey="inFeedNative" isVip={isVip} cmsAdNetworks={cmsData?.adNetworks} />
          </div>
        )}

        {/* ===================== TAB 4: WISHES & CUSTOM WISHES ===================== */}
        {activeTab === 'wishes' && (
          <div className="space-y-4">
            <ShayariHub
              lang={lang}
              onChangeLang={(code) => {
                setLang(code);
                playTapSound(muted);
              }}
              shareUrl={personalizedUrl}
              adminCustomWishes={cmsData?.customWishes || []}
              onShareWithPoster={(wishText, platform = 'whatsapp') =>
                handleUniversalShare({ customWishText: wishText, platform })
              }
            />
            <AdSlot slotKey="inFeedNative" isVip={isVip} cmsAdNetworks={cmsData?.adNetworks} />
          </div>
        )}

        {/* ===================== TAB 5: DEALS & VIP ===================== */}
        {activeTab === 'deals' && (
          <DealsAndVip
            isVip={isVip}
            vipPrice={vipPrice}
            sharesDone={sharesDone}
            serverConfig={serverConfig}
            cmsData={cmsData}
            onOpenVipModal={() => setPaymentModalOpen(true)}
            onShareWhatsApp={() => handleUniversalShare({ platform: 'whatsapp' })}
            onRewardUnlocked={() => unlockVip('Rewarded Video Ad')}
          />
        )}

        <footer className="mt-7 pb-3 text-center text-[10px] text-amber-100/40">
          <p className="font-semibold text-amber-200/60">
            ✨ {BRAND_CONFIG.name} • Celebrating 2027 Across India
          </p>
        </footer>
      </main>

      {/* Fixed Mobile App Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-amber-300/20 bg-[#080312]/92 px-2 pb-2 pt-1.5 backdrop-blur-xl">
        <div className="mx-auto grid max-w-[460px] grid-cols-5 gap-1">
          {[
            { id: 'gift', label: 'Gift', icon: Gift },
            { id: 'spin', label: 'Spin', icon: RotateCw },
            { id: 'poster', label: 'Poster', icon: ImageIcon },
            { id: 'wishes', label: 'Wishes', icon: MessageSquareHeart },
            { id: 'deals', label: 'VIP/Deals', icon: ShoppingBag },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSwitch(item.id)}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition ${
                  active ? 'bg-amber-400/20 text-amber-300' : 'text-amber-100/60'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'scale-110 text-amber-300' : ''}`} />
                <span className="mt-0.5 text-[10px] font-extrabold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Payment Modal */}
      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        defaultName={myName}
        telegramId={tgInfo.user?.id ? String(tgInfo.user.id) : ''}
        telegramInitData={tgInfo.initData}
        serverConfig={serverConfig}
        onVipUnlocked={(orderId) => unlockVip(`Order ${orderId}`)}
      />
    </div>
  );
}
