const express = require('express');
const path = require('path');
const fs = require('fs');

const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const ConsultationRecord = require('../models/ConsultationRecord');
const MedicalHistory = require('../models/MedicalHistory');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ensureArray } = require('../utils/validation');

const router = express.Router();

function uploadsBaseDir() {
  return path.join(__dirname, '..', 'uploads');
}

function ensureUploadsDir() {
  const dir = uploadsBaseDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function sanitizeFileName(name) {
  return String(name || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

// Create or update consultation notes for an appointment (Doctor)
router.put(
  '/appointment/:appointmentId',
  requireAuth,
  requireRole('doctor'),
  async (req, res) => {
    try {
      const { appointmentId } = req.params;
      const {
        chiefComplaint,
        symptoms,
        diagnosis,
        doctorNotes,
        followUpRecommendations,
        treatmentHistory,
        uploadedReports,
        prescriptionId
      } = req.body || {};

      const appointment = await Appointment.findById(appointmentId);
      if (!appointment) {
        return res.status(404).json({ success: false, message: 'Appointment not found' });
      }
      if (appointment.doctor.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }

      const record = await ConsultationRecord.findOneAndUpdate(
        { appointment: appointmentId },
        {
          patient: appointment.patient,
          doctor: appointment.doctor,
          appointment: appointment._id,
          chiefComplaint: chiefComplaint || null,
          symptoms: ensureArray(symptoms).filter(Boolean).map(s => String(s).trim()).filter(Boolean),
          diagnosis: diagnosis || null,
          doctorNotes: doctorNotes || null,
          followUpRecommendations: followUpRecommendations || null,
          treatmentHistory: ensureArray(treatmentHistory).filter(Boolean).map(s => String(s).trim()).filter(Boolean),
          uploadedReports: ensureArray(uploadedReports),
          prescription: prescriptionId || null
        },
        { new: true, upsert: true }
      );

      // Ensure history entry exists/updated
      const occurredAt = appointment.date || record.createdAt || new Date();
      await MedicalHistory.findOneAndUpdate(
        { patient: appointment.patient, entryType: 'consultation', appointment: appointment._id },
        {
          patient: appointment.patient,
          entryType: 'consultation',
          appointment: appointment._id,
          consultation: record._id,
          title: 'Consultation',
          summary: diagnosis ? `Diagnosis noted: ${diagnosis}` : 'Consultation notes updated',
          occurredAt,
          createdBy: req.user._id
        },
        { upsert: true }
      );

      if (prescriptionId) {
        await Prescription.findByIdAndUpdate(prescriptionId, { appointment: appointment._id }).catch(() => null);
      }

      await record.populate('patient', 'name email phone');
      await record.populate('doctor', 'name email specialization hospital');
      await record.populate('appointment');
      if (record.prescription) {
        await record.populate('prescription');
      }

      return res.json({ success: true, consultation: record });
    } catch (error) {
      console.error('Error saving consultation record:', error);
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

// Get consultation by appointment (Doctor or Patient with access)
router.get('/appointment/:appointmentId', requireAuth, async (req, res) => {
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

    const record = await ConsultationRecord.findOne({ appointment: appointmentId })
      .populate('patient', 'name email phone')
      .populate('doctor', 'name email specialization hospital')
      .populate('appointment')
      .populate('prescription');

    return res.json({ success: true, consultation: record || null });
  } catch (error) {
    console.error('Error fetching consultation record:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Upload a report as base64 (Doctor)
router.post(
  '/appointment/:appointmentId/reports',
  requireAuth,
  requireRole('doctor'),
  async (req, res) => {
    try {
      const { appointmentId } = req.params;
      const { fileName, mimeType, base64 } = req.body || {};

      if (!fileName || !base64) {
        return res.status(400).json({ success: false, message: 'fileName and base64 are required' });
      }

      const appointment = await Appointment.findById(appointmentId);
      if (!appointment) {
        return res.status(404).json({ success: false, message: 'Appointment not found' });
      }
      if (appointment.doctor.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }

      ensureUploadsDir();
      const safeName = sanitizeFileName(fileName);
      const unique = `${appointmentId}_${Date.now()}_${safeName}`;
      const filePath = path.join(uploadsBaseDir(), unique);
      const buffer = Buffer.from(base64, 'base64');
      fs.writeFileSync(filePath, buffer);

      const report = {
        filename: unique,
        originalName: fileName,
        mimeType: mimeType || 'application/octet-stream',
        size: buffer.length,
        url: `/uploads/${unique}`
      };

      const record = await ConsultationRecord.findOneAndUpdate(
        { appointment: appointmentId },
        {
          patient: appointment.patient,
          doctor: appointment.doctor,
          appointment: appointment._id
        },
        { new: true, upsert: true }
      );

      record.uploadedReports = Array.isArray(record.uploadedReports) ? record.uploadedReports : [];
      record.uploadedReports.push(report);
      await record.save();

      // Add history entry for report
      await MedicalHistory.create({
        patient: appointment.patient,
        entryType: 'report',
        appointment: appointment._id,
        consultation: record._id,
        title: 'Report uploaded',
        summary: fileName,
        occurredAt: new Date(),
        createdBy: req.user._id
      });

      return res.status(201).json({ success: true, report });
    } catch (error) {
      console.error('Error uploading report:', error);
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

module.exports = router;

