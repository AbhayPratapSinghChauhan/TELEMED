const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    filename: { type: String, trim: true },
    originalName: { type: String, trim: true },
    mimeType: { type: String, trim: true },
    size: { type: Number },
    url: { type: String, trim: true }
  },
  { _id: false }
);

const consultationRecordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true, index: true },

    chiefComplaint: { type: String, trim: true },
    symptoms: [{ type: String, trim: true }],
    diagnosis: { type: String, trim: true },
    doctorNotes: { type: String, trim: true },
    followUpRecommendations: { type: String, trim: true },

    treatmentHistory: [{ type: String, trim: true }],
    uploadedReports: [reportSchema],

    prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription' }
  },
  { timestamps: true }
);

consultationRecordSchema.index({ patient: 1, createdAt: -1 });
consultationRecordSchema.index({ doctor: 1, createdAt: -1 });

module.exports = mongoose.model('ConsultationRecord', consultationRecordSchema);

