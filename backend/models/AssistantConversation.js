const mongoose = require('mongoose');

const assistantMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const assistantConversationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true, default: 'Health Assistant' },
    messages: { type: [assistantMessageSchema], default: [] }
  },
  { timestamps: true }
);

assistantConversationSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model('AssistantConversation', assistantConversationSchema);

