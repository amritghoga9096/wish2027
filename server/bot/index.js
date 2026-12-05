import { Bot, InlineKeyboard, Keyboard } from 'grammy';
import { APP_CONFIG } from '../config.js';
import { PAYMENT_CONFIG } from '../paymentConfig.js';
import { getAffiliateDeals } from '../dealsConfig.js';
import { getCmsData } from '../cmsStore.js';
import {
  getOrCreateTelegramUser,
  getTelegramUserById,
  markChannelJoinedAndCreditReferral,
  getTopReferrers,
  getAllTelegramUserIds,
  getRecentOrders,
  getPlatformStats,
  markPrizeClaimSubmitted,
} from '../store.js';

let botInstance = null;

function isAdmin(telegramId) {
  return APP_CONFIG.telegram.adminIds.includes(String(telegramId));
}

/**
 * Telegram legacy Markdown me user ke naam me `_`, `*`, backtick ya `[`
 * hone se poora message parse fail ho jata hai (aur naam se link injection
 * bhi ho sakta hai). Isliye naam hamesha escape karke daalte hain.
 */
function escapeMd(value) {
  return String(value ?? '').replace(/([_*`\[])/g, '\\$1');
}

/**
 * VIP price aur free-VIP referral threshold hamesha CMS se aayenge —
 * wahi ek source of truth hai jo Admin Panel se control hota hai.
 * Pehle bot env values use karta tha, isliye panel se price badalne par
 * bot purani price dikhata tha aur referral threshold match nahi karta tha.
 */
function getVipPriceForDisplay() {
  const cmsPrice = Number(getCmsData()?.vip?.price);

  if (Number.isFinite(cmsPrice) && cmsPrice > 0) {
    return cmsPrice;
  }

  return PAYMENT_CONFIG.vipPack.price;
}

function getReferralsNeeded() {
  const cmsShares = Number(getCmsData()?.vip?.sharesForFreeVip);

  if (Number.isFinite(cmsShares) && cmsShares >= 1) {
    return Math.floor(cmsShares);
  }

  return APP_CONFIG.telegram.referralsForVip;
}

function buildFortuneSummary(name, luckyCode) {
  const seed = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const money = 84 + (seed % 16);
  const career = 82 + ((seed * 3) % 18);
  const love = 80 + ((seed * 5) % 20);
  const luck = 86 + ((seed * 7) % 14);
  const luckyNum = (seed % 9) + 1;
  const months = ['March', 'May', 'August', 'October', 'November', 'December'];
  const luckyMonth = months[seed % months.length];

  return (
    `🔮 *${escapeMd(name)} Ka 2027 Secret Report Card*\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `💰 *Paisa & Growth:* ${money}%\n` +
    `🚀 *Career & Success:* ${career}%\n` +
    `❤️ *Love & Family:* ${love}%\n` +
    `🍀 *Overall Luck:* ${luck}%\n\n` +
    `🎯 *Lucky Number:* #${luckyNum}\n` +
    `📅 *Biggest Breakthrough Month:* ${luckyMonth} 2027\n` +
    `🎟️ *Secret Lucky Code:* \`${luckyCode}\`\n\n` +
    `✨ _Neeche button se apna 1080×1920 HD Instagram/WhatsApp Story Poster download karein!_`
  );
}

function getMiniAppLaunchUrl(user) {
  const base = APP_CONFIG.telegram.miniAppUrl || APP_CONFIG.publicSiteUrl;
  const params = new URLSearchParams();
  if (user?.firstName) params.set('n', user.firstName);
  if (user?.telegramId) params.set('tgId', String(user.telegramId));
  return `${base}?${params.toString()}`;
}

/**
 * Persistent Bottom Reply Keyboard (Default Quick-Action Menu at Bottom of Telegram)
 */
function buildBottomReplyKeyboard() {
  return new Keyboard()
    .text('🎁 3D Gift App')
    .text('🔮 My 2027 Fortune')
    .row()
    .text('👥 Invite 3 = Free VIP')
    .text('🔥 2027 Loot Deals')
    .row()
    .text(`👑 VIP Pack (₹${getVipPriceForDisplay()})`)
    .text('🏆 Leaderboard')
    .resized()
    .persistent();
}

function buildMainMenuKeyboard(user) {
  const kb = new InlineKeyboard();
  const appUrl = getMiniAppLaunchUrl(user);

  if (appUrl.startsWith('https://')) {
    kb.webApp('🎁 Open 3D 2027 Gift & Poster App', appUrl).row();
  } else {
    kb.url('🎁 Open 3D 2027 Gift & Poster App', appUrl).row();
  }

  kb.text('🔮 My 2027 Fortune', 'menu_fortune')
    .text('👥 Invite 3 = Free VIP', 'menu_invite')
    .row();

  kb.text(`👑 Buy VIP (₹${getVipPriceForDisplay()})`, 'menu_vip')
    .text('🔥 2027 Loot Deals', 'menu_deals')
    .row();

  kb.text('🏆 Leaderboard', 'menu_leaderboard');
  return kb;
}

function buildForceJoinKeyboard() {
  const kb = new InlineKeyboard();
  const cleanChannel = APP_CONFIG.telegram.channelUsername.replace(/^@/, '');
  if (cleanChannel) {
    kb.url('📢 Join Official 2027 Channel', `https://t.me/${cleanChannel}`).row();
  }
  kb.text('✅ Joined! Verify & Unlock Gift', 'verify_join');
  return kb;
}

async function checkChannelMembership(api, userId) {
  const targetChannel = APP_CONFIG.telegram.channelId || APP_CONFIG.telegram.channelUsername;
  if (!targetChannel) return true;

  try {
    const member = await api.getChatMember(targetChannel, Number(userId));
    return ['member', 'administrator', 'creator', 'restricted'].includes(member.status);
  } catch (err) {
    // FAIL-CLOSED: Agar check hi nahi ho paya (bot channel admin nahi hai
    // ya API error hai) to user ko member MAT mano.
    // Pehle yahan `return true` tha — usse bina join kiye hi force-join
    // bypass ho jata tha aur referral credit bhi mil jata tha.
    // OWNER NOTE: Bot ko channel me Admin banana lazmi hai warna
    // saare users /start par ruk jayenge (jo sahi behaviour hai jab
    // config galat ho — pehle bot admin rights fix karein).
    console.warn('[Telegram Bot] Force-Join check FAILED (fail-closed, ensure Bot is Channel Admin):', err.message);
    return false;
  }
}

/**
 * Registers Telegram "/" Slash Command Auto-Suggestions + Welcome Screen (before START) + Menu Button
 */
async function configureBotProfileAndCommands(bot) {
  const publicCommands = [
    { command: 'start', description: '🎁 Start Wish2027 & Unlock 3D Gift Box' },
    { command: 'gift', description: '🎆 Open 3D 2027 Gift & HD Poster App' },
    { command: 'fortune', description: '🔮 Check My 2027 Paisa, Career & Love Report' },
    { command: 'invite', description: '👥 Invite 3 Friends = Free VIP Gold Pack' },
    { command: 'vip', description: `👑 Instant VIP Gold Pack (₹${getVipPriceForDisplay()})` },
    { command: 'deals', description: '🔥 Today’s 2027 New Year Loot Deals (70% OFF)' },
    { command: 'leaderboard', description: '🏆 Top Inviters Leaderboard' },
    { command: 'help', description: '❓ All Commands & Support' },
  ];

  try {
    // 1. Auto-suggestions when any user types "/" in Telegram
    await bot.api.setMyCommands(publicCommands);

    // 2. Extra admin commands visible ONLY to Owner Telegram IDs when typing "/"
    const adminCommands = [
      ...publicCommands,
      { command: 'stats', description: '📊 [Owner] Live Users & Revenue Dashboard' },
      { command: 'orders', description: '💳 [Owner] Recent VIP Orders List' },
      { command: 'broadcast', description: '📣 [Owner] Send Message to All Users' },
      { command: 'postdeal', description: '🛒 [Owner] Post Loot Deal to Channel' },
    ];
    for (const adminId of APP_CONFIG.telegram.adminIds) {
      await bot.api
        .setMyCommands(adminCommands, {
          scope: { type: 'chat', chat_id: Number(adminId) },
        })
        .catch(() => {});
    }

    // 3. Default Welcome Screen shown ABOVE the bottom "START" button for new users
    await bot.api
      .setMyDescription(
        '🎁 Welcome to Wish2027 Official Bot! 🇮🇳\n\n' +
          '✨ Open your 3D New Year 2027 Surprise Gift Box\n' +
          '🔮 Get your Secret 2027 Money, Career & Love Report\n' +
          '🖼️ Download 1080×1920 HD Instagram/WhatsApp Story Poster\n' +
          '🔥 Daily 70–90% OFF New Year Loot Deals\n\n' +
          '👇 Tap START below to unlock your 2027 Surprise!'
      )
      .catch(() => {});

    await bot.api
      .setMyShortDescription('🎁 3D New Year 2027 Gift Box, Fortune Posters & Daily Loot Deals 🇮🇳')
      .catch(() => {});

    // 4. Native bottom-left "Menu" button showing all "/" commands
    await bot.api
      .setChatMenuButton({ menu_button: { type: 'commands' } })
      .catch(() => {});

    console.log('✅ Telegram "/" Command Suggestions, Welcome Screen & Menu Button registered!');
  } catch (err) {
    console.warn('⚠️  Could not register Telegram command menu:', err.message);
  }
}

export function createTelegramBot() {
  const token = APP_CONFIG.telegram.botToken;
  if (!token) {
    console.log('ℹ️  TELEGRAM_BOT_TOKEN not set in .env — Telegram Bot standing by');
    return null;
  }

  const bot = new Bot(token);

  // --- Shared Action Handlers (Used by both /commands, Reply Buttons & Inline Buttons) ---
  const sendGiftApp = async (ctx) => {
    const { user } = await getOrCreateTelegramUser({
      telegramId: ctx.from.id,
      firstName: ctx.from.first_name || 'Friend',
      username: ctx.from.username || '',
    });
    const appUrl = getMiniAppLaunchUrl(user);
    const kb = new InlineKeyboard();
    if (appUrl.startsWith('https://')) {
      kb.webApp('🚀 Launch 3D 2027 Gift & Poster App', appUrl);
    } else {
      kb.url('🚀 Launch 3D 2027 Gift & Poster App', appUrl);
    }
    await ctx.reply(
      `🎁 *${escapeMd(user.firstName)}, aapka 3D 2027 Gift Box ready hai!*\n\nNeeche button dabakar interactive Three.js 3D Gift Box, Scratch Card aur HD Poster Maker kholein 👇`,
      { parse_mode: 'Markdown', reply_markup: kb }
    );
  };

  const sendFortune = async (ctx) => {
    const { user } = await getOrCreateTelegramUser({
      telegramId: ctx.from.id,
      firstName: ctx.from.first_name || 'Friend',
      username: ctx.from.username || '',
    });
    await ctx.reply(buildFortuneSummary(user.firstName, user.luckyCode), {
      parse_mode: 'Markdown',
      reply_markup: buildMainMenuKeyboard(user),
    });
  };

  const sendInviteInfo = async (ctx) => {
    const { user } = await getOrCreateTelegramUser({
      telegramId: ctx.from.id,
      firstName: ctx.from.first_name || 'Friend',
      username: ctx.from.username || '',
    });
    const botUsername = APP_CONFIG.telegram.botUsername || ctx.me?.username || 'Your2027Bot';
    const inviteLink = `https://t.me/${botUsername}?start=ref_${user.telegramId}`;
    const shareText = `🎁 ${user.firstName} ne aapko 2027 ka 3D Surprise Gift Box & Secret Fortune Card bheja hai! Touch karke kholo 👇`;
    const forwardUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareText)}`;

    const needed = getReferralsNeeded();
    const left = Math.max(0, needed - user.referralCount);

    const kb = new InlineKeyboard()
      .url('🚀 Share With Friends On Telegram', forwardUrl)
      .row()
      .text('🔙 Main Menu', 'menu_home');

    await ctx.reply(
      `👥 *Invite & Earn Free VIP Gold Pack!* 👑\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `📊 *Your Invites:* ${user.referralCount} / ${needed}\n` +
        `${user.isVip ? '✅ *VIP GOLD ALREADY UNLOCKED!*' : `🎯 Sirf *${left} aur dost* invite karo → Watermark-Free HD Poster + Photo Frame + Ad-Free VIP FREE unlock!`}\n\n` +
        `🔗 *Your Personal Viral Link:*\n\`${inviteLink}\``,
      { parse_mode: 'Markdown', reply_markup: kb }
    );
  };

  const sendVipInfo = async (ctx) => {
    const user = await getTelegramUserById(ctx.from.id);
    if (user?.isVip) {
      await ctx.reply(
        '👑 Aapka *VIP Gold 2027 Pack* pehle se ACTIVE hai! 3D App open karke saare VIP features enjoy karein.',
        { parse_mode: 'Markdown', reply_markup: buildMainMenuKeyboard(user) }
      );
      return;
    }

    const appUrl = getMiniAppLaunchUrl(
      user || { telegramId: ctx.from.id, firstName: ctx.from.first_name }
    );
    const kb = new InlineKeyboard();
    if (appUrl.startsWith('https://')) {
      kb.webApp(`💳 Pay ₹${getVipPriceForDisplay()} & Unlock VIP`, appUrl).row();
    } else {
      kb.url(`💳 Pay ₹${getVipPriceForDisplay()} & Unlock VIP`, appUrl).row();
    }
    kb.text('👥 OR Invite 3 Friends (Free)', 'menu_invite');

    await ctx.reply(
      `👑 *Wish2027 VIP Gold Pack — Sirf ₹${getVipPriceForDisplay()}!*\n\n` +
        `✅ Watermark-Free 1080×1920 HD Posters\n` +
        `✅ Apni Photo Wala Gold Frame\n` +
        `✅ Exclusive VIP Gold & Crimson Themes\n` +
        `✅ 100% Ad-Free Experience\n\n` +
        `Neeche click karke instant unlock karein 👇`,
      { parse_mode: 'Markdown', reply_markup: kb }
    );
  };

  const sendLootDeals = async (ctx) => {
    const deals = getAffiliateDeals();
    const kb = new InlineKeyboard();
    deals.forEach((d) => {
      kb.url(`${d.emoji} ${d.title} — ${d.price} (${d.discount})`, d.affiliateUrl).row();
    });
    kb.text('🔙 Main Menu', 'menu_home');

    await ctx.reply(
      `🔥 *Aaj Ke Best New Year 2027 Gift & Party Deals!* 🛍️\n\n` +
        `Verified Amazon & Flipkart top discounts — niche tap karke direct check karein 👇`,
      { parse_mode: 'Markdown', reply_markup: kb }
    );
  };

  const sendLeaderboard = async (ctx) => {
    const top = await getTopReferrers(10);
    if (!top.length) {
      await ctx.reply('🏆 Leaderboard abhi fresh hai! Sabse pehle 3 doston ko invite karke #1 Rank lein!');
      return;
    }
    const lines = top.map(
      (u, idx) => `${idx + 1}. *${escapeMd(u.firstName)}* — ${u.referralCount} invites ${u.isVip ? '👑' : ''}`
    );
    await ctx.reply(`🏆 *Wish2027 Top Inviters Leaderboard*\n━━━━━━━━━━━━━━━━━━\n${lines.join('\n')}`, {
      parse_mode: 'Markdown',
    });
  };

  // --------------------------------------------------------------------------
  // /start [ref_USERID] — Entry + Force-Join Gate + Default Bottom Buttons
  // --------------------------------------------------------------------------
  bot.command('start', async (ctx) => {
    const from = ctx.from;
    if (!from) return;

    const payload = (ctx.match || '').trim();
    const referredBy = payload.startsWith('ref_') ? payload.replace('ref_', '').trim() : null;
    const claimCode = payload.startsWith('claim_') ? payload.replace('claim_', '').trim().toUpperCase() : null;

    const { user } = await getOrCreateTelegramUser({
      telegramId: from.id,
      username: from.username || '',
      firstName: from.first_name || 'Friend',
      lastName: from.last_name || '',
      referredBy,
    });

    // Handle Real Prize Winner Claim directly via /start claim_CLAIMCODE!
    if (claimCode) {
      const verifiedClaim = markPrizeClaimSubmitted(claimCode, from);
      if (verifiedClaim) {
        await ctx.reply(
          `🏆🎉 *CONGRATULATIONS ${escapeMd(user.firstName)}!*\n\n` +
            `Aapka Real Prize Claim verify ho gaya hai!\n` +
            `🎁 *Prize:* ${escapeMd(verifiedClaim.prizeLabel)}\n` +
            `🎟️ *Claim Code:* \`${verifiedClaim.claimCode}\`\n\n` +
            `✅ Hamari team ko notification mil gaya hai. Aap apna naam & UPI/Delivery details isi chat mein bhej dein — 24 ghante ke andar contact hoga!`,
          { parse_mode: 'Markdown', reply_markup: buildBottomReplyKeyboard() }
        );

        // Immediately alert Owner Admins on Telegram!
        for (const adminId of APP_CONFIG.telegram.adminIds) {
          ctx.api
            .sendMessage(
              Number(adminId),
              `🚨 *NEW REAL PRIZE CLAIM!*\n━━━━━━━━━━━━━━━━━━\n🎁 *Prize:* ${escapeMd(verifiedClaim.prizeLabel)}\n🎟️ *Code:* \`${verifiedClaim.claimCode}\`\n👤 *Winner:* ${escapeMd(from.first_name)} (@${escapeMd(from.username || 'no_username')})\n🆔 *Telegram ID:* \`${from.id}\``,
              { parse_mode: 'Markdown' }
            )
            .catch(() => {});
        }
        return;
      } else {
        await ctx.reply(
          `⚠️ Ye claim code invalid hai ya pehle hi claim ho chuka hai. Agar aapne real prize jeeta hai toh screenshot ke saath support par message karein.`,
          { parse_mode: 'Markdown' }
        );
      }
    }

    const isMember = await checkChannelMembership(ctx.api, from.id);

    if (!isMember) {
      await ctx.reply(
        `🎁 *Namaste ${escapeMd(user.firstName)}!*\n\n` +
          `Aapka *2027 3D Surprise Gift Box + Secret Fortune Poster* ready hai!\n\n` +
          `Unlock karne ke liye bas 1 chhota step:\n` +
          `1️⃣ Hamara Official Channel join karein (Daily 70–90% OFF New Year Deals & Free Packs)\n` +
          `2️⃣ Neeche *Verify* button dabaiye 👇`,
        {
          parse_mode: 'Markdown',
          reply_markup: buildForceJoinKeyboard(),
        }
      );
      return;
    }

    const { referrer, referrerJustUnlockedVip } = await markChannelJoinedAndCreditReferral(
      from.id,
      getReferralsNeeded()
    );

    if (referrer) {
      const refNeeded = getReferralsNeeded();
      const notifyMsg = referrerJustUnlockedVip
        ? `🎉👑 *BADHAI HO ${escapeMd(referrer.firstName)}!*\n\n*${escapeMd(user.firstName)}* ne aapke invite link se join kar liya! Aapke *${refNeeded}/${refNeeded} invites* poore ho gaye hain.\n\n✅ Aapka *VIP GOLD 2027 PACK FREE UNLOCK* ho gaya hai!`
        : `🔥 *Great News ${escapeMd(referrer.firstName)}!*\n\n*${escapeMd(user.firstName)}* ne aapke link se Wish2027 join kiya!\n📊 Free VIP Progress: *${referrer.referralCount}/${refNeeded} Invites*`;

      ctx.api.sendMessage(Number(referrer.telegramId), notifyMsg, { parse_mode: 'Markdown' }).catch(() => {});
    }

    // Set persistent bottom reply keyboard first
    await ctx.reply(
      `🎆 *Welcome to Wish2027, ${escapeMd(user.firstName)}!* 🇮🇳\n` +
        `Neeche quick buttons aur \`/\` commands ready hain 👇`,
      {
        parse_mode: 'Markdown',
        reply_markup: buildBottomReplyKeyboard(),
      }
    );

    // Send main interactive inline card
    await ctx.reply(
      `🎁 *Your 2027 Surprise Dashboard*\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `🎟️ *Lucky Code:* \`${user.luckyCode}\`\n` +
        `${user.isVip ? '👑 *Status:* VIP GOLD ACTIVE' : `👥 *Free VIP Progress:* ${user.referralCount}/${getReferralsNeeded()} Friends Invited`}\n\n` +
        `📌 *Quick Commands:* /gift • /fortune • /invite • /deals • /vip`,
      {
        parse_mode: 'Markdown',
        reply_markup: buildMainMenuKeyboard(user),
      }
    );
  });

  // --------------------------------------------------------------------------
  // SLASH COMMANDS (Matching Telegram "/" Auto-Suggestions!)
  // --------------------------------------------------------------------------
  bot.command('gift', sendGiftApp);
  bot.command('fortune', sendFortune);
  bot.command('invite', sendInviteInfo);
  bot.command('vip', sendVipInfo);
  bot.command('deals', sendLootDeals);
  bot.command('leaderboard', sendLeaderboard);
  bot.command('help', async (ctx) => {
    await ctx.reply(
      `❓ *Wish2027 Bot Commands Guide*\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `/start — Restart & Open Main Menu\n` +
        `/gift — 🎆 Open 3D 2027 Gift Box & HD Poster App\n` +
        `/fortune — 🔮 Check Your 2027 Secret Fortune\n` +
        `/invite — 👥 Invite 3 Friends = Free VIP Gold\n` +
        `/vip — 👑 Instant VIP Gold Pack (₹${getVipPriceForDisplay()})\n` +
        `/deals — 🔥 Best New Year 2027 Gift Deals\n` +
        `/leaderboard — 🏆 Top Inviters Ranking\n\n` +
        `💡 _Type "/" anytime to see clickable command suggestions!_`,
      { parse_mode: 'Markdown', reply_markup: buildBottomReplyKeyboard() }
    );
  });

  // --------------------------------------------------------------------------
  // PERSISTENT BOTTOM KEYBOARD TEXT HANDLERS
  // --------------------------------------------------------------------------
  bot.hears('🎁 3D Gift App', sendGiftApp);
  bot.hears('🔮 My 2027 Fortune', sendFortune);
  bot.hears('👥 Invite 3 = Free VIP', sendInviteInfo);
  bot.hears('🔥 2027 Loot Deals', sendLootDeals);
  bot.hears(/^👑 VIP Pack/, sendVipInfo);
  bot.hears('🏆 Leaderboard', sendLeaderboard);

  // --------------------------------------------------------------------------
  // INLINE CALLBACK HANDLERS
  // --------------------------------------------------------------------------
  bot.callbackQuery('verify_join', async (ctx) => {
    const from = ctx.from;
    const isMember = await checkChannelMembership(ctx.api, from.id);

    if (!isMember) {
      await ctx.answerCallbackQuery({
        text: '❌ Pehle Official Channel join karein, phir Verify dabaiye!',
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery({ text: '✅ Verified! Welcome to Wish2027!' });

    const { user, referrer, referrerJustUnlockedVip } = await markChannelJoinedAndCreditReferral(
      from.id,
      getReferralsNeeded()
    );

    if (referrer) {
      const refNeeded = getReferralsNeeded();
      const notifyMsg = referrerJustUnlockedVip
        ? `🎉👑 *BADHAI HO ${escapeMd(referrer.firstName)}!*\n\nAapke *${refNeeded}/${refNeeded} invites* poore ho gaye hain — *VIP GOLD 2027 PACK FREE UNLOCK* ho gaya hai!`
        : `🔥 *${escapeMd(from.first_name)}* ne aapke invite link se join kiya! Progress: *${referrer.referralCount}/${refNeeded}*`;
      ctx.api.sendMessage(Number(referrer.telegramId), notifyMsg, { parse_mode: 'Markdown' }).catch(() => {});
    }

    await ctx.editMessageText(
      `✅ *Channel Verified! Welcome ${escapeMd(user?.firstName || from.first_name)}!* 🎆\n\n` +
        `Ab aap apna *3D 2027 Gift Box*, *HD Instagram/WhatsApp Story Poster* aur *Daily Loot Deals* access kar sakte hain!`,
      {
        parse_mode: 'Markdown',
        reply_markup: buildMainMenuKeyboard(user),
      }
    );

    await ctx.reply('👇 Bottom quick menu activated!', {
      reply_markup: buildBottomReplyKeyboard(),
    });
  });

  bot.callbackQuery('menu_fortune', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendFortune(ctx);
  });

  bot.callbackQuery('menu_invite', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendInviteInfo(ctx);
  });

  bot.callbackQuery('menu_vip', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendVipInfo(ctx);
  });

  bot.callbackQuery('menu_deals', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendLootDeals(ctx);
  });

  bot.callbackQuery('menu_leaderboard', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendLeaderboard(ctx);
  });

  bot.callbackQuery('menu_home', async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await getTelegramUserById(ctx.from.id);
    await ctx.reply('🎁 *Wish2027 Main Menu* — Choose an option below:', {
      parse_mode: 'Markdown',
      reply_markup: buildMainMenuKeyboard(
        user || { telegramId: ctx.from.id, firstName: ctx.from.first_name }
      ),
    });
  });

  // --------------------------------------------------------------------------
  // OWNER ADMIN COMMANDS: /stats, /orders, /broadcast, /postdeal
  // --------------------------------------------------------------------------
  bot.command('stats', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Owner-only command. Add your Telegram ID to TELEGRAM_ADMIN_IDS in .env');
    }
    const s = await getPlatformStats();
    await ctx.reply(
      `📊 *Wish2027 Live Owner Dashboard*\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👥 Total Bot Users: *${s.totalUsers}*\n` +
        `📢 Channel Verified: *${s.joinedUsers}*\n` +
        `👑 Total VIP Users: *${s.vipUsers}*\n` +
        `💳 Paid Orders: *${s.paidOrdersCount}*\n` +
        `💰 Total Revenue: *₹${s.totalRevenue}*\n` +
        `🎬 Rewarded Ad Views: *${s.rewardedAdViews || 0}*\n` +
        `🛒 Affiliate Deal Clicks: *${s.affiliateClicks || 0}*`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.command('orders', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Owner-only command.');
    }
    const list = await getRecentOrders(10);
    if (!list.length) {
      return ctx.reply('💳 Abhi tak koi order nahi aaya hai.');
    }
    const lines = list.map((o) => {
      const method = o.paymentMethod || o.mode || '';
      const utrPart =
        o.utrStatus === 'PENDING' && o.utr ? ` • UTR: \`${o.utr}\`` : '';
      return `• \`${o.orderId}\` — ₹${o.amount} [${o.status}] (${method}) (${o.customerName})${utrPart}`;
    });
    await ctx.reply(`💳 *Recent 10 Orders*\n━━━━━━━━━━━━━━━━━━\n${lines.join('\n')}`, {
      parse_mode: 'Markdown',
    });
  });

  bot.command('broadcast', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Owner-only command.');
    }
    const text = (ctx.match || '').trim();
    if (!text) {
      return ctx.reply('Usage: `/broadcast 🔥 New Year 2027 Flash Deal Live! Check now...`', {
        parse_mode: 'Markdown',
      });
    }

    const ids = await getAllTelegramUserIds();
    await ctx.reply(`📣 Broadcasting to *${ids.length}* users...`, { parse_mode: 'Markdown' });

    let sent = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await ctx.api.sendMessage(Number(id), text, { parse_mode: 'Markdown' });
        sent++;
      } catch {
        failed++;
      }
      await new Promise((r) => setTimeout(r, 55));
    }

    await ctx.reply(`✅ Broadcast Complete!\nDelivered: *${sent}* | Blocked/Failed: *${failed}*`, {
      parse_mode: 'Markdown',
    });
  });

  bot.command('postdeal', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Owner-only command.');
    }
    const targetChannel = APP_CONFIG.telegram.channelId || APP_CONFIG.telegram.channelUsername;
    if (!targetChannel) {
      return ctx.reply('⚠️ Set TELEGRAM_CHANNEL_ID in .env first.');
    }
    const parts = (ctx.match || '').split('|').map((s) => s.trim());
    if (parts.length < 3) {
      return ctx.reply('Usage: `/postdeal Fairy Lights 300 LED | ₹299 (70% OFF) | https://amzn.to/...`', {
        parse_mode: 'Markdown',
      });
    }
    const [title, price, url] = parts;
    const kb = new InlineKeyboard().url('🛒 Grab Deal Now', url);
    await ctx.api.sendMessage(
      targetChannel,
      `🔥 *NEW YEAR 2027 LOOT DEAL!*\n\n🎁 *${title}*\n💸 *Offer Price:* ${price}\n\n⚡ _Limited stock — jaldi grab karein!_`,
      { parse_mode: 'Markdown' }
    );
    await ctx.reply('✅ Deal posted to Official Channel!');
  });

  bot.catch((err) => {
    console.error('[Telegram Bot Error]', err.message || err);
  });

  botInstance = bot;
  return bot;
}

async function startBot() {
  let bot;
  try {
    bot = createTelegramBot();
    if (!bot) return null;
    await bot.api.getMe();
    await configureBotProfileAndCommands(bot);
    bot.start({
      onStart: (botInfo) => {
        console.log(`🤖 Telegram Bot LIVE as @${botInfo.username} (Slash Suggestions + Menu + Force-Join Active)`);
      },
    }).catch((err) => {
      console.error('[Bot] Polling stopped:', err?.message || err);
      if (botInstance === bot) botInstance = null;
    });
    return bot;
  } catch (err) {
    console.error('⚠️  Telegram Bot failed to start (check TELEGRAM_BOT_TOKEN in .env):', err.message);
    // Failed bot ko instance me mat rakho — warna health/status galat "running" dikhayega.
    if (botInstance === bot) {
      botInstance = null;
    }
    return null;
  }
}

/**
 * Admin Panel → Settings se TELEGRAM_BOT_TOKEN / TELEGRAM_BOT_USERNAME
 * badalne par purana bot band karke naye token se dobara start karta hai.
 * Naya token galat ho to bot band rahega (log me reason ayega) — panel se
 * sahi token dobara save karne par ye function phir chalega aur bot live
 * ho jayega. Server kabhi crash nahi hota is flow se.
 */
let lifecycle = Promise.resolve();

export function startTelegramBot() {
  lifecycle = lifecycle.catch(() => {}).then(() => startBot());
  return lifecycle;
}

export function restartTelegramBot() {
  lifecycle = lifecycle.catch(() => {}).then(async () => {
  const oldBot = botInstance;
  botInstance = null;

  if (oldBot) {
    try {
      await oldBot.stop();
      console.log('🤖 Telegram Bot stopped (settings change — restarting with new config)...');
    } catch (err) {
      console.warn('[Bot Restart] Purana bot stop nahi ho paya:', err?.message || err);
    }
  }

  return startBot();
  });
  return lifecycle;
}

export function getBotInstance() {
  return botInstance;
}

if (process.argv[1] && process.argv[1].endsWith('bot/index.js')) {
  import('../db.js').then(({ connectDatabase }) =>
    connectDatabase().then(() => startTelegramBot())
  );
}
