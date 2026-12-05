import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    telegramId: {
      type: String,
      default: '',
      index: true,
    },

    // Secure browser guest-order ownership
    // Raw access token is never stored in MongoDB.
    // select:false — admin/list queries me hash kabhi bahar nahi jayega.
    // Owner verification ke liye query me explicitly '+guestAccessTokenHash' select hota hai.
    guestAccessTokenHash: {
      type: String,
      default: undefined,
      select: false,
    },

    guestAccessTokenExpiresAt: {
      type: Date,
      default: null,
    },

    plan: {
      type: String,
      default: 'vip_gold_2027',
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      default: 'INR',
    },

    customerName: {
      type: String,
      default: 'Guest User',
      trim: true,
    },

    customerPhone: {
      type: String,
      default: '',
      trim: true,
    },

    customerEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },

    // Overall order/payment status
    status: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },

    // Payment integration mode
    mode: {
      type: String,
      enum: ['demo', 'live', 'manual'],
      default: 'manual',
    },

    // Payment method selected by customer
    // 'razorpay' = Orders API auto flow (signature/webhook verified)
    // 'razorpay_link' = legacy manual Payment Link flow (UTR + admin approval)
    paymentMethod: {
      type: String,
      enum: [
        'manual_upi',
        'razorpay_link',
        'razorpay',
        'basepay',
        'legacy',
      ],
      default: 'legacy',
      index: true,
    },

    paymentUrl: {
      type: String,
      default: null,
    },

    qrCode: {
      type: String,
      default: null,
    },

    // Razorpay Orders API identifiers (server-side reconciliation ke liye)
    razorpayOrderId: {
      type: String,
      default: undefined,
      trim: true,
    },

    razorpayPaymentId: {
      type: String,
      default: undefined,
      trim: true,
    },

    // BasePay platform order number (sync response ka orderNo) — reconciliation ke liye
    gatewayOrderNo: {
      type: String,
      default: undefined,
      trim: true,
    },

    // Customer-submitted UTR / transaction reference
    // NOTE: Order creation par ye field BHEJNA HI NAHI hai (undefined rakho).
    // Pehle create-order me utr: '' jata tha jo minlength + unique index se
    // dusre orders ko fail kar sakta tha — wo bug server/index.js me fix hai.
    utr: {
      type: String,
      trim: true,
      minlength: 4,
      maxlength: 100,
      default: undefined,
    },

    utrSubmittedAt: {
      type: Date,
      default: null,
    },

    // Manual payment verification status
    utrStatus: {
      type: String,
      enum: [
        'NOT_SUBMITTED',
        'PENDING',
        'APPROVED',
        'REJECTED',
      ],
      default: 'NOT_SUBMITTED',
      index: true,
    },

    // Admin verification information
    reviewedBy: {
      type: String,
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    rejectionReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },

    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate guest access-token hashes.
orderSchema.index(
  { guestAccessTokenHash: 1 },
  {
    unique: true,
    sparse: true,
  }
);

// Prevent the same non-empty UTR from being submitted
// against multiple orders. Empty string index me shaamil nahi hai.
orderSchema.index(
  { utr: 1 },
  {
    unique: true,
    partialFilterExpression: {
      utr: { $type: 'string', $ne: '' },
    },
  }
);

// Ek Razorpay order/payment dusre order par reuse nahi ho sakta.
orderSchema.index(
  { razorpayOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayOrderId: { $type: 'string', $ne: '' },
    },
  }
);

orderSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: 'string', $ne: '' },
    },
  }
);

// Efficient admin payment-review queries
orderSchema.index({
  status: 1,
  utrStatus: 1,
  createdAt: -1,
});

export const OrderModel =
  mongoose.models.Order ||
  mongoose.model('Order', orderSchema);
