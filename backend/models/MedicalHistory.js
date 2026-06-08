const mongoose = require('mongoose');

const medicalHistoryEntrySchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entryType: {
      type: String,
      enum: ['appointment', 'consultation', 'diagnosis', 'prescription', 'report', 'note', 'follow_up', 'treatment'],
      required: true,
      index: true
    },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', index: true },
    consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'ConsultationRecord', index: true },
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', index: true },

    title: { type: String, trim: true },
    summary: { type: String, trim: true },
    occurredAt: { type: Date, required: true, index: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

medicalHistoryEntrySchema.index({ patient: 1, occurredAt: -1 });

module.exports = mongoose.model('MedicalHistory', medicalHistoryEntrySchema);

