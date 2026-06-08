const mongoose = require('mongoose');

const translationSessionSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', index: true },
    startedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    isEnabled: { type: Boolean, default: false },
    sourceLanguage: { type: String, trim: true },
    targetLanguage: { type: String, trim: true },
    provider: { type: String, default: 'BHASHINI' },

    lastError: { type: String, trim: true },
    failureCount: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

translationSessionSchema.index({ appointment: 1, createdAt: -1 });
translationSessionSchema.index({ startedBy: 1, createdAt: -1 });

module.exports = mongoose.model('TranslationSession', translationSessionSchema);

