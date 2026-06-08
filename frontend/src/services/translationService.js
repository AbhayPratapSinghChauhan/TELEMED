import { apiFetch } from './api';

export async function createTranslationSession({ appointmentId, isEnabled, sourceLanguage, targetLanguage }) {
  return await apiFetch('/api/translation/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appointmentId, isEnabled, sourceLanguage, targetLanguage })
  });
}

export async function computeTranslation({
  audioBase64,
  audioMimeType,
  sourceLanguage,
  targetLanguage,
  appointmentId,
  sessionId
}) {
  return await apiFetch('/api/translation/compute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64,
      audioMimeType,
      sourceLanguage,
      targetLanguage,
      appointmentId,
      sessionId
    })
  });
}

