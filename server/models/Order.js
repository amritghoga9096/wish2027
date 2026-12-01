import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    telegramId: { type: String, default: '' },
    plan: { type: String, default: 'vip_gold_2027' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    customerName: { type: String, default: 'Guest User' },
    customerPhone: { type: String, default: '' },
    customerEmail: { type: String, default: '' },
    status: { type: String, default: 'PENDING', index: true }, // PENDING | PAID | FAILED
    mode: { type: String, default: 'demo' }, // demo | live
    paymentUrl: { type: String, default: null },
    qrCode: { type: String, default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const OrderModel = mongoose.models.Order || mongoose.model('Order', orderSchema);
