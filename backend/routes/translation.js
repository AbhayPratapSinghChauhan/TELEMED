const express = require('express');

const TranslationSession = require('../models/TranslationSession');
const { requireAuth } = require('../middleware/auth');
const { computeSpeechToSpeech, getPipelineConfig } = require('../services/bhashiniClient');
const { requireFields } = require('../utils/validation');

const router = express.Router();

router.get('/config', requireAuth, async (req, res) => {
  try {
    const config = await getPipelineConfig();
    return res.json({
      success: true,
      endpoint: config.endpoint ? 'configured' : 'missing'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/session', requireAuth, async (req, res) => {
  try {
    const { appointmentId, isEnabled, sourceLanguage, targetLanguage } = req.body || {};
    const session = await TranslationSession.create({
      appointment: appointmentId || null,
      startedBy: req.user._id,
      isEnabled: !!isEnabled,
      sourceLanguage: sourceLanguage || null,
      targetLanguage: targetLanguage || null,
      provider: 'BHASHINI'
    });
    return res.status(201).json({ success: true, session });
  } catch (error) {
    console.error('Error creating translation session:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Non-blocking translation compute: errors returned but should never break video call
router.post('/compute', requireAuth, async (req, res) => {
  const missing = requireFields(req.body, ['audioBase64', 'sourceLanguage', 'targetLanguage']);
  if (missing.length > 0) {
    return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
  }

  try {
    const { audioBase64, audioMimeType, sourceLanguage, targetLanguage, appointmentId, sessionId } = req.body || {};

    const out = await computeSpeechToSpeech({
      audioBase64,
      audioMimeType,
      sourceLanguage,
      targetLanguage
    });

    if (sessionId) {
      await TranslationSession.findByIdAndUpdate(sessionId, {
        $inc: { successCount: 1 },
        lastError: null
      }).catch(() => null);
    }

    return res.json({ success: true, result: out });
  } catch (error) {
    console.error('Translation compute failed:', error.message);
    if (req.body?.sessionId) {
      await TranslationSession.findByIdAndUpdate(req.body.sessionId, {
        $inc: { failureCount: 1 },
        lastError: error.message
      }).catch(() => null);
    } else if (req.body?.appointmentId) {
      await TranslationSession.create({
        appointment: req.body.appointmentId,
        startedBy: req.user._id,
        isEnabled: true,
        sourceLanguage: req.body.sourceLanguage,
        targetLanguage: req.body.targetLanguage,
        provider: 'BHASHINI',
        lastError: error.message,
        failureCount: 1
      }).catch(() => null);
    }

    return res.status(200).json({
      success: false,
      message: 'Translation unavailable',
      error: error.message
    });
  }
});

module.exports = router;

