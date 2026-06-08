const express = require('express');

const Appointment = require('../models/Appointment');
const MedicalHistory = require('../models/MedicalHistory');
const ConsultationRecord = require('../models/ConsultationRecord');
const Prescription = require('../models/Prescription');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

async function canDoctorAccessPatient(doctorId, patientId) {
  const count = await Appointment.countDocuments({ doctor: doctorId, patient: patientId });
  return count > 0;
}

// Patient: get their complete medical history timeline
router.get('/patient', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const entries = await MedicalHistory.find({ patient: req.user._id })
      .sort({ occurredAt: -1 })
      .limit(500)
      .populate('appointment')
      .populate('consultation')
      .populate('prescription');

    return res.json({ success: true, entries });
  } catch (error) {
    console.error('Error fetching patient medical history:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Doctor: view patient history (must have treated patient)
router.get('/patient/:patientId', requireAuth, requireRole('doctor'), async (req, res) => {
  try {
    const { patientId } = req.params;
    const allowed = await canDoctorAccessPatient(req.user._id, patientId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const entries = await MedicalHistory.find({ patient: patientId })
      .sort({ occurredAt: -1 })
      .limit(500)
      .populate('appointment')
      .populate('consultation')
      .populate('prescription');

    return res.json({ success: true, entries });
  } catch (error) {
    console.error('Error fetching doctor patient history:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Doctor or patient: history for a specific appointment's patient
router.get('/for-appointment/:appointmentId', requireAuth, async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const isPatient = appointment.patient.toString() === req.user._id.toString();
    const isDoctor = appointment.doctor.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const entries = await MedicalHistory.find({ patient: appointment.patient })
      .sort({ occurredAt: -1 })
      .limit(500)
      .populate('appointment')
      .populate('consultation')
      .populate('prescription');

    return res.json({ success: true, patientId: appointment.patient, entries });
  } catch (error) {
    console.error('Error fetching appointment medical history:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Backfill endpoint (admin only) - optional safe tool to create timeline entries from existing data
router.post('/admin/backfill', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const appointments = await Appointment.find({}).sort({ createdAt: 1 }).limit(5000);
    const prescriptions = await Prescription.find({}).sort({ createdAt: 1 }).limit(5000);
    const consultations = await ConsultationRecord.find({}).sort({ createdAt: 1 }).limit(5000);

    let created = 0;

    for (const apt of appointments) {
      await MedicalHistory.findOneAndUpdate(
        { patient: apt.patient, entryType: 'appointment', appointment: apt._id },
        {
          patient: apt.patient,
          entryType: 'appointment',
          appointment: apt._id,
          title: 'Appointment',
          summary: apt.reason,
          occurredAt: apt.date || apt.createdAt || new Date(),
          createdBy: apt.patient
        },
        { upsert: true }
      );
      created += 1;
    }

    for (const p of prescriptions) {
      await MedicalHistory.findOneAndUpdate(
        { patient: p.patient, entryType: 'prescription', prescription: p._id },
        {
          patient: p.patient,
          entryType: 'prescription',
          appointment: p.appointment || null,
          prescription: p._id,
          title: 'Prescription',
          summary: p.diagnosis || 'Prescription issued',
          occurredAt: p.createdAt || new Date(),
          createdBy: p.doctor
        },
        { upsert: true }
      );
      created += 1;
    }

    for (const c of consultations) {
      await MedicalHistory.findOneAndUpdate(
        { patient: c.patient, entryType: 'consultation', consultation: c._id },
        {
          patient: c.patient,
          entryType: 'consultation',
          appointment: c.appointment || null,
          consultation: c._id,
          prescription: c.prescription || null,
          title: 'Consultation',
          summary: c.diagnosis ? `Diagnosis noted: ${c.diagnosis}` : 'Consultation',
          occurredAt: c.createdAt || new Date(),
          createdBy: c.doctor
        },
        { upsert: true }
      );
      created += 1;
    }

    return res.json({ success: true, message: 'Backfill complete', created });
  } catch (error) {
    console.error('Error backfilling medical history:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;

