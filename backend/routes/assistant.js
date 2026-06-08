const express = require('express');

const { requireAuth } = require('../middleware/auth');
const AssistantConversation = require('../models/AssistantConversation');
const { buildPreliminaryGuidance } = require('../services/assistantService');
const { requireFields } = require('../utils/validation');

const router = express.Router();

router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const conversations = await AssistantConversation.find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(50);
    return res.json({ success: true, conversations });
  } catch (error) {
    console.error('Error fetching assistant conversations:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/conversations', requireAuth, async (req, res) => {
  try {
    const conversation = await AssistantConversation.create({ user: req.user._id, messages: [] });
    return res.status(201).json({ success: true, conversation });
  } catch (error) {
    console.error('Error creating assistant conversation:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/conversations/:conversationId', requireAuth, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const conversation = await AssistantConversation.findOne({ _id: conversationId, user: req.user._id });
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }
    return res.json({ success: true, conversation });
  } catch (error) {
    console.error('Error fetching assistant conversation:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/conversations/:conversationId/messages', requireAuth, async (req, res) => {
  const missing = requireFields(req.body, ['message']);
  if (missing.length > 0) {
    return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
  }

  try {
    const { conversationId } = req.params;
    const userMessage = String(req.body.message || '').trim();
    const conversation = await AssistantConversation.findOne({ _id: conversationId, user: req.user._id });
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    conversation.messages.push({ role: 'user', content: userMessage, createdAt: new Date() });
    const guidance = await buildPreliminaryGuidance(userMessage, req.user._id, conversation.messages);
    conversation.messages.push({ role: 'assistant', content: guidance.reply, createdAt: new Date() });
    await conversation.save();

    return res.json({
      success: true,
      reply: guidance.reply,
      recommendDoctor: guidance.recommendDoctor,
      urgent: guidance.urgent,
      conversation
    });
  } catch (error) {
    console.error('Error handling assistant message:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;

