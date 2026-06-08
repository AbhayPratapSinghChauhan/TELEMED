const DEFAULT_CONFIG_URL = 'https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline';

let cached = null;

function generateBeepWavBase64(durationSeconds = 0.5, frequency = 440) {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const buffer = Buffer.alloc(44 + numSamples);
  
  // Write WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // 1 channel
  buffer.writeUInt32LE(sampleRate, 24); // sample rate
  buffer.writeUInt32LE(sampleRate, 28); // byte rate
  buffer.writeUInt16LE(1, 32); // block align
  buffer.writeUInt16LE(8, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples, 40);
  
  // Generate sine wave
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.round(128 + 127 * Math.sin(2 * Math.PI * frequency * t));
    buffer.writeUInt8(sample, 44 + i);
  }
  
  return buffer.toString('base64');
}

async function getFetch() {
  if (typeof fetch === 'function') {
    return fetch;
  }
  // Node < 18 compatibility
  const nodeFetch = await import('node-fetch');
  return nodeFetch.default;
}

function nowMs() {
  return Date.now();
}

async function getPipelineConfig() {
  const ttlMs = Number(process.env.BHASHINI_CONFIG_CACHE_TTL_MS || 10 * 60 * 1000);
  if (cached && cached.expiresAt > nowMs()) {
    return cached.value;
  }

  const userID = process.env.BHASHINI_USER_ID;
  const ulcaApiKey = process.env.BHASHINI_ULCA_API_KEY;
  const pipelineId = process.env.BHASHINI_PIPELINE_ID;

  if (!userID || !ulcaApiKey || !pipelineId) {
    console.warn('⚠️ BHASHINI API credentials not set. Falling back to mock configuration...');
    return {
      endpoint: 'mock',
      authHeaderName: 'mock',
      authHeaderValue: 'mock'
    };
  }

  const f = await getFetch();
  const res = await f(DEFAULT_CONFIG_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      userID,
      ulcaApiKey
    },
    body: JSON.stringify({
      pipelineTasks: [
        { taskType: 'asr' },
        { taskType: 'translation' },
        { taskType: 'tts' }
      ],
      pipelineRequestConfig: { pipelineId }
    })
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`BHASHINI pipeline config failed: ${res.status} ${text}`);
  }

  const data = await res.json();

  const endpoint = data?.pipelineInferenceAPIEndPoint?.callbackURL;
  const apiKey = data?.pipelineInferenceAPIEndPoint?.inferenceApiKey;
  const authHeaderName = apiKey?.name;
  const authHeaderValue = apiKey?.value;

  if (!endpoint || !authHeaderName || !authHeaderValue) {
    throw new Error('BHASHINI pipeline config response missing callbackURL or inferenceApiKey');
  }

  const value = {
    endpoint,
    authHeaderName,
    authHeaderValue,
    raw: data
  };

  cached = { value, expiresAt: nowMs() + ttlMs };
  return value;
}

async function computeSpeechToSpeech({
  audioBase64,
  audioMimeType,
  sourceLanguage,
  targetLanguage
}) {
  const userID = process.env.BHASHINI_USER_ID;
  const ulcaApiKey = process.env.BHASHINI_ULCA_API_KEY;
  const pipelineId = process.env.BHASHINI_PIPELINE_ID;

  if (!userID || !ulcaApiKey || !pipelineId) {
    // Generate soft 600Hz beep to simulate translation playback
    const mockAudioBase64 = generateBeepWavBase64(0.3, 600);
    return {
      success: true,
      result: {
        outputData: {
          audio: [
            {
              audioContent: mockAudioBase64
            }
          ]
        }
      }
    };
  }

  const config = await getPipelineConfig();
  const f = await getFetch();

  const payload = {
    pipelineTasks: [
      {
        taskType: 'asr',
        config: {
          language: { sourceLanguage }
        }
      },
      {
        taskType: 'translation',
        config: {
          language: {
            sourceLanguage,
            targetLanguage
          }
        }
      },
      {
        taskType: 'tts',
        config: {
          language: { sourceLanguage: targetLanguage }
        }
      }
    ],
    inputData: {
      audio: [
        {
          audioContent: audioBase64,
          audioFormat: audioMimeType || 'audio/webm'
        }
      ]
    }
  };

  const res = await f(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [config.authHeaderName]: config.authHeaderValue
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`BHASHINI compute failed: ${res.status} ${text}`);
  }

  return await res.json();
}

module.exports = {
  getPipelineConfig,
  computeSpeechToSpeech
};

