import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, unique: true, index: true },
    username: { type: String, default: '' },
    firstName: { type: String, default: 'Friend' },
    lastName: { type: String, default: '' },
    referredBy: { type: String, default: null, index: true },
    referralCount: { type: Number, default: 0 },
    isVip: { type: Boolean, default: false },
    vipSource: { type: String, default: '' }, // 'referral' | 'payment' | 'admin'
    luckyCode: { type: String, default: '' },
    joinedChannel: { type: Boolean, default: false },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const TelegramUserModel =
  mongoose.models.TelegramUser || mongoose.model('TelegramUser', userSchema);
