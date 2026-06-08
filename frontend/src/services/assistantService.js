import { apiFetch } from './api';

export async function listConversations() {
  return await apiFetch('/api/assistant/conversations');
}

export async function createConversation() {
  return await apiFetch('/api/assistant/conversations', { method: 'POST' });
}

export async function getConversation(conversationId) {
  return await apiFetch(`/api/assistant/conversations/${conversationId}`);
}

export async function sendMessage(conversationId, message) {
  return await apiFetch(`/api/assistant/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  });
}

