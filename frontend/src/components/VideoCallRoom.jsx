import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ZegoUIKitPrebuilt } from '@zegocloud/zego-uikit-prebuilt';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import TranslationSettingsPanel from './TranslationSettingsPanel';
import { createTranslationSession, computeTranslation } from '../services/translationService';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function VideoCallRoom() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [translationEnabled, setTranslationEnabled] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState('en');
  const [targetLanguage, setTargetLanguage] = useState('hi');
  const [translationStatus, setTranslationStatus] = useState('Translation is off.');
  const translationSessionIdRef = useRef(null);
  const translationLoopRef = useRef({ stop: false, mediaRecorder: null, stream: null });

  // WebRTC socket connection for translation
  const socketRef = useRef(null);
  const [translationMessages, setTranslationMessages] = useState([]);

  const meetingContainerRef = useRef(null);

  // Fetch appointment details
  useEffect(() => {
    const fetchAppointment = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/api/appointments/${appointmentId}`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const data = await res.json();
        if (!data.success) {
          setError(data.message || 'Unable to load appointment');
          return;
        }

        setAppointment(data.appointment);
      } catch (err) {
        console.error('Failed to load appointment', err);
        setError('Unable to load appointment details. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    if (appointmentId) {
      fetchAppointment();
    }
  }, [appointmentId]);

  // Socket setup for translation audio relay
  useEffect(() => {
    if (!user || !appointmentId) return;

    const socket = io(API_BASE);
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🔌 Connected to translation signaling socket');
      socket.emit('join-room', {
        appointmentId,
        user: {
          id: user._id || user.id,
          name: user.name,
          role: user.role
        }
      });
    });

    socket.on('translation-event', ({ audioBase64, sourceText, translatedText, senderName }) => {
      console.log(`🔊 Received translation from ${senderName}: "${translatedText}"`);
      
      // Add message to Translation Log
      setTranslationMessages(prev => [
        ...prev,
        {
          sender: senderName,
          text: translatedText,
          isSelf: false,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);

      // Play audio translation
      if (audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
        audio.play().catch(e => console.error('Failed to play received audio translation:', e));
      }
    });

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [appointmentId, user]);

  // Translation loop: separate audio capture, never blocks video call
  useEffect(() => {
    const stopLoop = async () => {
      translationLoopRef.current.stop = true;
      try {
        translationLoopRef.current.mediaRecorder?.stop?.();
      } catch (_) {}
      if (translationLoopRef.current.stream) {
        for (const t of translationLoopRef.current.stream.getTracks()) t.stop();
      }
      translationLoopRef.current.mediaRecorder = null;
      translationLoopRef.current.stream = null;
    };

    const startLoop = async () => {
      translationLoopRef.current.stop = false;
      setTranslationStatus('Starting translation...');

      let sessionId = null;
      try {
        const session = await createTranslationSession({
          appointmentId,
          isEnabled: true,
          sourceLanguage,
          targetLanguage
        });
        sessionId = session?.session?._id || null;
      } catch (_) {
        // Non-fatal: continue without session logging
      }
      translationSessionIdRef.current = sessionId;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        setTranslationStatus('Microphone permission denied for translation (call still works).');
        setTranslationEnabled(false);
        return;
      }

      translationLoopRef.current.stream = stream;

      let mimeType = '';
      const preferred = ['audio/webm;codecs=opus', 'audio/webm'];
      for (const mt of preferred) {
        if (window.MediaRecorder && MediaRecorder.isTypeSupported(mt)) {
          mimeType = mt;
          break;
        }
      }

      if (!window.MediaRecorder) {
        setTranslationStatus('Translation not supported in this browser (MediaRecorder missing).');
        setTranslationEnabled(false);
        return;
      }

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      translationLoopRef.current.mediaRecorder = recorder;

      recorder.ondataavailable = async (ev) => {
        if (!translationEnabled || translationLoopRef.current.stop) return;
        if (!ev.data || ev.data.size < 1000) return;

        try {
          const arrayBuffer = await ev.data.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
          const audioBase64 = btoa(binary);

          const result = await computeTranslation({
            audioBase64,
            audioMimeType: ev.data.type || mimeType || 'audio/webm',
            sourceLanguage,
            targetLanguage,
            appointmentId,
            sessionId: translationSessionIdRef.current
          });

          if (result?.success && result?.result) {
            const outputAudioBase64 =
              result.result?.pipelineResponse?.[2]?.audio?.[0]?.audioContent ||
              result.result?.outputData?.audio?.[0]?.audioContent ||
              null;
            
            // Extract transcribed and translated texts if available
            const sourceText = result.result?.pipelineResponse?.[0]?.output?.[0]?.source || 
                               result.result?.pipelineResponse?.[0]?.output?.[0]?.target || '';
            const translatedText = result.result?.pipelineResponse?.[1]?.output?.[0]?.target || '';

            if (outputAudioBase64) {
              setTranslationStatus('Translating...');
              
              // Broadcast to other peer
              if (socketRef.current) {
                socketRef.current.emit('translation-event', {
                  appointmentId,
                  audioBase64: outputAudioBase64,
                  sourceText,
                  translatedText,
                  senderName: user.name
                });
              }

              // Render locally in Translation Log
              setTranslationMessages(prev => [
                ...prev,
                {
                  sender: 'You',
                  text: sourceText ? `${sourceText} ➔ ${translatedText}` : translatedText,
                  isSelf: true,
                  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]);
            } else {
              setTranslationStatus('Translation received (no audio output).');
            }
          } else {
            setTranslationStatus('Translation unavailable (call unaffected).');
          }
        } catch (_) {
          setTranslationStatus('Translation failed (call unaffected).');
        }
      };

      recorder.onerror = () => {
        setTranslationStatus('Translation error (call unaffected).');
      };

      try {
        recorder.start(2500);
        setTranslationStatus('Translation running (call unaffected).');
      } catch (e) {
        setTranslationStatus('Unable to start translation (call unaffected).');
        setTranslationEnabled(false);
      }
    };

    if (!translationEnabled) {
      stopLoop();
      setTranslationStatus('Translation is off.');
      return;
    }

    startLoop();
    return () => {
      stopLoop();
    };
  }, [translationEnabled, appointmentId, sourceLanguage, targetLanguage]);

  // ZEGOCLOUD Video Call initialization
  useEffect(() => {
    if (!appointment || !user || !meetingContainerRef.current) {
      return;
    }

    try {
      const appID = Number(import.meta.env.VITE_ZEGO_APP_ID);
      const serverSecret = import.meta.env.VITE_ZEGO_SERVER_SECRET;

      if (!appID || !serverSecret) {
        console.error('ZEGOCLOUD credentials are not configured');
        setError('Video consultation is not configured. Please contact support.');
        return;
      }

      const roomID = appointmentId;
      const userID = user._id || user.id || `${Date.now()}`;
      const userName = user.name || 'User';

      const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
        appID,
        serverSecret,
        roomID,
        userID,
        userName
      );

      const zp = ZegoUIKitPrebuilt.create(kitToken);

      zp.joinRoom({
        container: meetingContainerRef.current,
        sharedLinks: [
          {
            name: 'Consultation link',
            url: `${window.location.origin}/consult/${appointmentId}`
          }
        ],
        scenario: {
          mode: ZegoUIKitPrebuilt.OneONoneCall
        },
        showScreenSharingButton: true
      });

      return () => {
        if (zp && typeof zp.destroy === 'function') {
          zp.destroy();
        }
      };
    } catch (err) {
      console.error('Failed to initialize ZEGOCLOUD call', err);
      setError('Unable to start video consultation. Please try again later.');
    }
  }, [appointment, user, appointmentId]);

  const handleLeaveCall = () => {
    navigate('/dashboard');
  };

  if (loading) {
    return <div className="video-room video-room--center">Loading consultation...</div>;
  }

  if (error) {
    return (
      <div className="video-room video-room--center">
        <div className="video-room__error">
          <p>{error}</p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="video-room">
      <header className="video-room__header">
        <div>
          <h2>TeleMed Consultation</h2>
          <p>
            {appointment?.patient?.name} with Dr. {appointment?.doctor?.name}
          </p>
        </div>
        <button className="btn btn-outline" onClick={handleLeaveCall}>
          Leave Call
        </button>
      </header>

      <div className="video-room__content">
        {/* Left column: Video Call Stage and Translation controls */}
        <div className="video-room__stage" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <TranslationSettingsPanel
            enabled={translationEnabled}
            onToggle={setTranslationEnabled}
            sourceLanguage={sourceLanguage}
            targetLanguage={targetLanguage}
            onSourceLanguageChange={setSourceLanguage}
            onTargetLanguageChange={setTargetLanguage}
            statusText={translationStatus}
          />
          <div
            ref={meetingContainerRef}
            style={{ width: '100%', height: '65vh', borderRadius: '12px', overflow: 'hidden' }}
          />
        </div>

        {/* Right column: Translation logs (speech to speech status log) */}
        <div className="video-room__chat">
          <div className="chat__header">
            <h3>Translation Log</h3>
          </div>
          <div className="chat__messages" style={{ overflowY: 'auto', flex: 1 }}>
            {translationMessages.length === 0 ? (
              <div className="chat__empty">
                Speech-to-speech translation is active. Turn translation on, choose your languages, and talk to start!
              </div>
            ) : (
              translationMessages.map((msg, idx) => (
                <div key={idx} className={`chat__message ${msg.isSelf ? 'chat__message--self' : ''}`}>
                  <div className="chat__sender">{msg.sender}</div>
                  <div className="chat__text">{msg.text}</div>
                  <div className="chat__time">{msg.time}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default VideoCallRoom;
