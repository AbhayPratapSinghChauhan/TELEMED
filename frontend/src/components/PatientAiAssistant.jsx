import React, { useState, useEffect, useRef } from 'react';
import { listConversations, createConversation, sendMessage, getConversation } from '../services/assistantService';

export default function PatientAiAssistant({ onBack, onViewPrescriptions }) {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [language, setLanguage] = useState('en'); // 'en' or 'hi'
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState('');
  const [initError, setInitError] = useState('');
  const [speakReplies, setSpeakReplies] = useState(true);
  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    initAssistant();
    setupSpeechRecognition();

    // Warm up/preload speech synthesis voices for the browser
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.getVoices();
        };
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const initAssistant = async () => {
    try {
      setLoading(true);
      setInitError('');
      const list = await listConversations();
      let activeConv = null;

      if (list.success && list.conversations.length > 0) {
        // Load the most recent conversation
        activeConv = list.conversations[0];
        const detail = await getConversation(activeConv._id);
        if (detail.success) {
          setConversation(detail.conversation);
          setMessages(detail.conversation.messages);
        } else {
          throw new Error('Failed to load conversation details.');
        }
      } else {
        // Create a new conversation if none exists
        const newConv = await createConversation();
        if (newConv.success) {
          setConversation(newConv.conversation);
          setMessages(newConv.conversation.messages);
        } else {
          throw new Error('Failed to create a new session.');
        }
      }
    } catch (err) {
      console.error('Error starting AI Assistant:', err);
      setInitError(err.message || 'Failed to initialize AI Assistant session. Please try logging out and back in.');
    } finally {
      setLoading(false);
    }
  };

  const setupSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Speech recognition not supported in this browser.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      setListening(true);
      setMicError('');
      // Play a subtle startup beep
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      } catch (_) {}
    };

    rec.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript) {
        setInputText(prev => (prev ? prev + ' ' + finalTranscript : finalTranscript));
        setInterimText('');
      } else {
        setInterimText(interimTranscript);
      }
    };

    rec.onerror = (e) => {
      console.error('Speech recognition error:', e.error);
      if (e.error === 'not-allowed') {
        setMicError(
          language === 'hi'
            ? '❌ माइक्रोफ़ोन अनुमति ब्लॉक है। कृपया ब्राउज़र एड्रेस बार में लॉक आइकॉन पर क्लिक करके अनुमति दें।'
            : '❌ Microphone permission blocked. Please allow mic access via the browser address bar lock icon.'
        );
      } else {
        setMicError(`❌ Mic error: ${e.error}`);
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      setInterimText('');
      // Play a subtle shutdown beep
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      } catch (_) {}
    };

    recognitionRef.current = rec;
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. Please try Chrome, Edge, or Safari.');
      return;
    }

    if (listening) {
      recognitionRef.current.stop();
    } else {
      setMicError('');
      setInterimText('');
      recognitionRef.current.lang = language === 'hi' ? 'hi-IN' : 'en-US';
      recognitionRef.current.start();
    }
  };

  const speakText = (text) => {
    if (!window.speechSynthesis) return;

    // Cancel any current speech
    window.speechSynthesis.cancel();

    // Clean up Markdown formatting from text
    let cleanText = text
      .replace(/\*\*?/g, '') // Remove bold asterisks
      .replace(/__?/g, '')  // Remove underscores
      .replace(/#+\s?/g, '') // Remove headers
      .replace(/-\s/g, '')   // Remove bullets
      .replace(/`{3}[\s\S]*?`{3}/g, '') // Remove code blocks
      .replace(/`[^`]+`/g, ''); // Remove inline code

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Auto-detect language by scanning for Devnagari (Hindi) character blocks
    const isHindiText = /[\u0900-\u097F]/.test(cleanText);

    try {
      const voices = window.speechSynthesis.getVoices();
      if (isHindiText) {
        utterance.lang = 'hi-IN';
        const voice = voices.find(v => 
          v.lang.toLowerCase().startsWith('hi') || 
          v.name.toLowerCase().includes('hindi') || 
          v.lang.toLowerCase().includes('hi-in')
        );
        if (voice) {
          utterance.voice = voice;
        }
      } else {
        utterance.lang = 'en-US';
        const voice = voices.find(v => 
          v.lang.toLowerCase().startsWith('en') || 
          v.name.toLowerCase().includes('english') || 
          v.lang.toLowerCase().includes('en-us')
        );
        if (voice) {
          utterance.voice = voice;
        }
      }
    } catch (_) {}

    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    window.speechSynthesis.speak(utterance);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !conversation) return;

    const userMsg = inputText.trim();
    setInputText('');
    setLoading(true);

    // Optimistically add patient message
    setMessages(prev => [...prev, { role: 'user', content: userMsg, createdAt: new Date() }]);

    try {
      const res = await sendMessage(conversation._id, userMsg);
      if (res.success) {
        setMessages(res.conversation.messages);
        if (speakReplies && res.reply) {
          speakText(res.reply);
        }
      }
    } catch (err) {
      console.error('Error sending message:', err);
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I encountered an error connecting to the server. Please try again.', createdAt: new Date() }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Start a new health consultation session?')) return;
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    try {
      setLoading(true);
      setInitError('');
      const newConv = await createConversation();
      if (newConv.success) {
        setConversation(newConv.conversation);
        setMessages(newConv.conversation.messages);
      } else {
        throw new Error('Failed to create a new session.');
      }
    } catch (err) {
      console.error('Error resetting conversation:', err);
      setInitError(err.message || 'Failed to reset conversation session.');
    } finally {
      setLoading(false);
    }
  };

  const sendGreeting = async (greeting) => {
    setInputText(greeting);
  };

  return (
    <div className="ai-assistant">
      <div className="container" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)', maxWidth: '800px', margin: '0 auto' }}>
        
        {/* Header */}
        <div className="patient-appointments__header" style={{ marginBottom: '1rem', flexShrink: 0 }}>
          <button className="btn btn-text" onClick={() => {
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            onBack();
          }}>
            ← Back to Dashboard
          </button>
          <div style={{ display: 'flex', justifycontent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '0.5rem' }}>
            <div>
              <h2>AI Health Assistant (🤖 एआई स्वास्थ्य सहायक)</h2>
              <p>Speak or type your symptoms. AI will analyze them and can issue prescription suggestions.</p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-outline" onClick={handleReset} disabled={loading}>
                🔄 New Chat
              </button>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--panel)', border: '1px solid var(--outline)', padding: '0.75rem 1rem', borderRadius: '12px', marginBottom: '1rem', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontWeight: '500', fontSize: '0.9rem' }}>Choose Input Language (भाषा चुनें):</span>
            <button
              className={`btn ${language === 'en' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setLanguage('en')}
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem' }}
            >
              English
            </button>
            <button
              className={`btn ${language === 'hi' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setLanguage('hi')}
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem' }}
            >
              हिन्दी
            </button>
            <span style={{ margin: '0 0.5rem', color: 'var(--outline)' }}>|</span>
            <button
              className={`btn ${speakReplies ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                const newSpeak = !speakReplies;
                setSpeakReplies(newSpeak);
                if (!newSpeak && window.speechSynthesis) {
                  window.speechSynthesis.cancel();
                }
              }}
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
              title={speakReplies ? 'Mute AI Voice (आवाज बंद करें)' : 'Unmute AI Voice (आवाज चालू करें)'}
            >
              {speakReplies ? (language === 'hi' ? '🔊 आवाज़ ऑन' : '🔊 Voice On') : (language === 'hi' ? '🔇 आवाज़ ऑफ़' : '🔇 Voice Off')}
            </button>
          </div>
          <div style={{ fontSize: '0.85rem', color: listening ? 'red' : 'var(--muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            {listening && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'red', display: 'inline-block', animation: 'pulse 1s infinite' }} />}
            {listening ? 'Microphone Active (सुन रहा है...)' : 'Microphone Ready'}
          </div>
        </div>

        {/* Suggestions Bar */}
        {messages.length === 0 && conversation && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', flexShrink: 0 }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)', alignSelf: 'center' }}>Try saying:</span>
            <button className="btn btn-outline" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', borderRadius: '20px' }} onClick={() => sendGreeting('Hello')}>
              👋 Hello
            </button>
            <button className="btn btn-outline" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', borderRadius: '20px' }} onClick={() => sendGreeting('Namaste')}>
              🙏 Namaste (नमस्ते)
            </button>
            <button className="btn btn-outline" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', borderRadius: '20px' }} onClick={() => sendGreeting('Hi, I have a fever')}>
              🤒 Hi, I have a fever
            </button>
          </div>
        )}

        {/* Chat Window */}
        <div className="chat__messages" style={{ flex: 1, overflowY: 'auto', background: '#050816', border: '1px solid var(--outline)', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {initError ? (
            <div className="chat__empty" style={{ margin: 'auto', textAlign: 'center', color: '#ff4d4d' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>⚠️</div>
              <h4>Connection Failed</h4>
              <p style={{ margin: '0.5rem 0 1rem', fontSize: '0.95rem' }}>{initError}</p>
              <button className="btn btn-outline" onClick={initAssistant} disabled={loading} style={{ margin: '0 auto' }}>
                {loading ? 'Retrying...' : '🔄 Retry Connection'}
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="chat__empty" style={{ margin: 'auto' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🤖</div>
              <h4>Namaste & Hello!</h4>
              <p>I am your AI Health Assistant. Please tell me your symptoms (e.g. cold, cough, fever, acidity).</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
                (मैं आपका एआई स्वास्थ्य सहायक हूँ। कृपया मुझे अपने लक्षण बताएं जैसे जुकाम, बुखार, गैस या एसिडिटी। मैं आपके लिए पर्चा भी लिख सकता हूँ।)
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isSelf = msg.role === 'user';
              const containsPrescription = msg.content.includes('prescription') || msg.content.includes('प्रिस्क्रिप्शन') || msg.content.includes('पर्चे');
              
              return (
                <div
                  key={idx}
                  className={`chat__message ${isSelf ? 'chat__message--self' : ''}`}
                  style={{
                    alignSelf: isSelf ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    whiteSpace: 'pre-wrap',
                    background: isSelf ? '#1d2745' : '#0b1020',
                    borderRadius: '16px',
                    borderTopRightRadius: isSelf ? '2px' : '16px',
                    borderTopLeftRadius: isSelf ? '16px' : '2px',
                    padding: '1rem',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    position: 'relative',
                    borderColor: isSelf ? 'rgba(108, 140, 255, 0.5)' : 'var(--outline)'
                  }}
                >
                  <div className="chat__sender" style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: '0.35rem' }}>
                    {isSelf ? 'You (आप)' : 'AI Health Assistant'}
                  </div>
                  <div className="chat__text" style={{ fontSize: '0.95rem', lineHeight: '1.5' }}>
                    {msg.content}
                  </div>
                  
                  {/* Redirect button inside bot messages if prescription was created */}
                  {!isSelf && containsPrescription && (
                    <div style={{ marginTop: '0.85rem', borderTop: '1px solid var(--outline)', paddingTop: '0.75rem' }}>
                      <button
                        className="btn btn-primary"
                        onClick={onViewPrescriptions}
                        style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                      >
                        💊 View My Prescriptions (पर्चे देखें)
                      </button>
                    </div>
                  )}

                  <div className="chat__time" style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '0.5rem', textAlign: 'right' }}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Real-time Transcription Display / Error box */}
        {listening && (
          <div style={{ padding: '0.5rem 1rem', background: 'rgba(108, 140, 255, 0.15)', borderRadius: '10px', border: '1px dashed rgba(108, 140, 255, 0.4)', fontSize: '0.85rem', color: 'var(--primary)', marginBottom: '0.5rem', fontStyle: 'italic', flexShrink: 0 }}>
            🎙️ {interimText || (language === 'hi' ? 'सुन रहा है... कुछ बोलें...' : 'Listening... Speak now...')}
          </div>
        )}

        {micError && (
          <div style={{ color: 'var(--danger)', fontSize: '0.85rem', padding: '0.5rem 1rem', background: 'rgba(235, 87, 87, 0.1)', borderRadius: '10px', border: '1px solid rgba(235, 87, 87, 0.3)', marginBottom: '0.5rem', flexShrink: 0 }}>
            {micError}
          </div>
        )}

        {/* Input Bar */}
        <form className="chat__composer" onSubmit={handleSend} style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, paddingBottom: '1rem' }}>
          <button
            type="button"
            className={`btn ${listening ? 'btn-danger' : 'btn-outline'}`}
            onClick={toggleListening}
            disabled={loading || !conversation}
            title="Speak (बोलकर बताएं)"
            style={{ width: '50px', height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', padding: 0 }}
          >
            {listening ? '🛑' : '🎤'}
          </button>
          <input
            type="text"
            placeholder={
              !conversation 
                ? (language === 'hi' ? 'चैट शुरू नहीं हो सकी...' : 'Unable to start chat...')
                : (language === 'hi' ? 'अपने लक्षण यहाँ लिखें या बोलें...' : 'Type or speak your symptoms here...')
            }
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={loading || !conversation}
            style={{ flex: 1, borderRadius: '10px', border: '1px solid var(--outline)', background: '#050816', color: 'var(--text)', padding: '0.65rem 0.85rem', fontSize: '0.95rem', opacity: !conversation ? 0.6 : 1 }}
          />
          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading || !inputText.trim() || !conversation}
            style={{ minWidth: '80px', height: '46px' }}
          >
            {loading ? '...' : language === 'hi' ? 'भेजें' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
