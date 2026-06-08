const mongoose = require('mongoose');

const orderTrackingSchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['Placed', 'Preparing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'],
    required: true
  },
  location: {
    type: String,
    required: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  notes: {
    type: String
  }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription',
    required: true
  },
  items: [{
    name: { type: String, required: true },
    dosage: { type: String },
    quantity: { type: Number, default: 1 },
    price: { type: Number, required: true }
  }],
  totalPrice: {
    type: Number,
    required: true
  },
  deliveryAddress: {
    type: String,
    required: true
  },
  contactPhone: {
    type: String,
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['COD', 'QR'],
    default: 'COD'
  },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Refunded'],
    default: 'Pending'
  },
  transactionId: {
    type: String
  },
  status: {
    type: String,
    enum: ['Placed', 'Preparing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'],
    default: 'Placed',
    index: true
  },
  estimatedDelivery: {
    type: Date
  },
  trackingHistory: {
    type: [orderTrackingSchema],
    default: []
  }
}, {
  timestamps: true
});

// Auto-add tracking entry on status update or order creation
orderSchema.pre('save', function(next) {
  // If the status is modified or it's a new order
  if (this.isModified('status') || this.isNew) {
    const defaultLocation = this.isNew ? 'Pharmacy Order Received' : `Vendor Processing: ${this.status}`;
    
    // Check if the current status is already in the history to avoid duplicates on save
    const lastHistory = this.trackingHistory[this.trackingHistory.length - 1];
    if (!lastHistory || lastHistory.status !== this.status) {
      this.trackingHistory.push({
        status: this.status,
        location: defaultLocation,
        updatedAt: new Date(),
        notes: `Order status changed to ${this.status}`
      });
    }
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
