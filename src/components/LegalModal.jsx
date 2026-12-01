import React from 'react';
import { X } from 'lucide-react';
import { BRAND_CONFIG } from '../config/monetization.js';

const CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    body: `${BRAND_CONFIG.name} (${BRAND_CONFIG.domain}) respects your privacy. Names and birth months entered for greeting cards and 2027 fortune posters are processed in your browser to generate personalized cards. Photos uploaded for VIP frames stay locally on your device canvas and are not stored on our servers. Third-party advertising partners (such as Adsterra, Monetag, or Google AdSense) and affiliate partners (Amazon/Flipkart) may use cookies to serve relevant ads or track referrals. Contact us at ${BRAND_CONFIG.contactEmail} for any privacy requests.`,
  },
  terms: {
    title: 'Terms & Conditions',
    body: `${BRAND_CONFIG.name} is an entertainment and festive greeting platform for New Year 2027. All 2027 fortune cards, lucky numbers, and scratch blessings are generated purely for fun and festive sharing. VIP Gold Pack purchases unlock digital features (watermark-free HD posters, premium themes, photo frame, and ad-free mode) immediately upon confirmed payment. Users agree not to misuse links for spam or misleading claims.`,
  },
  refund: {
    title: 'Refund & Support Policy',
    body: `VIP Gold Pack unlocks instant digital customization features. If your payment was debited but VIP did not unlock due to network issues, please email your Order ID to ${BRAND_CONFIG.contactEmail} within 48 hours for prompt manual activation or refund review.`,
  },
};

export default function LegalModal({ type, onClose }) {
  if (!type || !CONTENT[type]) return null;
  const item = CONTENT[type];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-amber-400/30 bg-[#140724] p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 text-amber-100 hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 className="font-display text-xl font-bold text-amber-200">{item.title}</h3>
        <p className="mt-3 text-xs leading-relaxed text-amber-100/80">{item.body}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-amber-400/20 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
        >
          Close
        </button>
      </div>
    </div>
  );
}
