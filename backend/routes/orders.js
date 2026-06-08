const express = require('express');
const { requireAuth } = require('../middleware/auth');
const Order = require('../models/Order');
const Prescription = require('../models/Prescription');
const User = require('../models/User');
const { requireFields } = require('../utils/validation');

const router = express.Router();

// 1. Patient places an order from a prescription
router.post('/', requireAuth, async (req, res) => {
  const missing = requireFields(req.body, ['prescriptionId', 'vendorId', 'deliveryAddress', 'contactPhone']);
  if (missing.length > 0) {
    return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
  }

  try {
    const { prescriptionId, vendorId, deliveryAddress, contactPhone, paymentMethod, transactionId } = req.body;

    // Check if prescription exists and belongs to the patient
    const prescription = await Prescription.findOne({ _id: prescriptionId, patient: req.user._id });
    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Prescription not found or access denied.' });
    }

    // Check if vendor is valid
    const vendor = await User.findOne({ _id: vendorId, role: 'vendor' });
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Selected pharmacy vendor not found.' });
    }

    // Prepare items with simulated pricing (e.g. 150 INR per medicine)
    const items = prescription.medications.map(med => ({
      name: med.name,
      dosage: med.dosage,
      quantity: 1,
      price: 150 // Constant demo price per medicine line item
    }));

    const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const order = new Order({
      patient: req.user._id,
      vendor: vendorId,
      prescription: prescriptionId,
      items,
      totalPrice,
      deliveryAddress,
      contactPhone,
      paymentMethod: paymentMethod || 'COD',
      paymentStatus: paymentMethod === 'QR' ? 'Paid' : 'Pending', // Mark as Paid if online transfer mock succeeded
      transactionId: transactionId || null,
      status: 'Placed',
      estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) // Default ETA is 2 days from now
    });

    await order.save();

    return res.status(201).json({ success: true, message: 'Order placed successfully', order });
  } catch (error) {
    console.error('Error placing order:', error);
    return res.status(500).json({ success: false, message: 'Server error placing order' });
  }
});

// 2. Patient retrieves their list of orders
router.get('/patient', requireAuth, async (req, res) => {
  try {
    const orders = await Order.find({ patient: req.user._id })
      .populate('vendor', 'name email pharmacyName pharmacyAddress')
      .sort({ createdAt: -1 });

    return res.json({ success: true, orders });
  } catch (error) {
    console.error('Error fetching patient orders:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching orders' });
  }
});

// 3. Vendor retrieves list of orders assigned to them
router.get('/vendor', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ success: false, message: 'Access denied. Vendor role required.' });
    }

    const orders = await Order.find({ vendor: req.user._id })
      .populate('patient', 'name email phone address')
      .sort({ createdAt: -1 });

    return res.json({ success: true, orders });
  } catch (error) {
    console.error('Error fetching vendor orders:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching orders' });
  }
});

// 4. Get order details (patient or vendor)
router.get('/:orderId', requireAuth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId)
      .populate('patient', 'name email phone')
      .populate('vendor', 'name email pharmacyName pharmacyAddress');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Check authorization
    const isPatient = String(order.patient._id) === String(req.user._id);
    const isVendor = String(order.vendor._id) === String(req.user._id);

    if (!isPatient && !isVendor) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    return res.json({ success: true, order });
  } catch (error) {
    console.error('Error fetching order details:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching order' });
  }
});

// 5. Vendor updates order status, location log, and ETA
router.patch('/:orderId/status', requireAuth, async (req, res) => {
  if (req.user.role !== 'vendor') {
    return res.status(403).json({ success: false, message: 'Access denied. Vendor role required.' });
  }

  const missing = requireFields(req.body, ['status', 'location']);
  if (missing.length > 0) {
    return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
  }

  try {
    const { status, location, notes, estimatedDelivery, paymentStatus } = req.body;
    const order = await Order.findOne({ _id: req.params.orderId, vendor: req.user._id });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found or not assigned to this vendor.' });
    }

    order.status = status;
    if (estimatedDelivery) {
      order.estimatedDelivery = new Date(estimatedDelivery);
    }
    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }

    // Push new status update to tracking history
    order.trackingHistory.push({
      status,
      location,
      notes: notes || `Order status updated to ${status}`,
      updatedAt: new Date()
    });

    await order.save();

    return res.json({ success: true, message: 'Order status updated successfully', order });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({ success: false, message: 'Server error updating order' });
  }
});

module.exports = router;
