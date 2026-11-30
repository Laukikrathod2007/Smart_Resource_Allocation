import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Radio, Send, Sparkles, X } from 'lucide-react';
import { resolveApiBaseUrl } from '../utils/triage';

function float32ToPcm16Base64(float32) {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(bytes.length / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }
  return samples;
}

export default function LiveVoiceCopilot({ open, onClose, authToken, onSendTranscriptToIntake }) {
  const [status, setStatus] = useState('disconnected'); // disconnected | connecting | live | error
  const [micActive, setMicActive] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [textDraft, setTextDraft] = useState('');
  const [transcript, setTranscript] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Connect your microphone or type a quick prompt to triage a field request hands-free in English, Hindi, Hinglish, or Marathi.',
    },
  ]);

  const wsRef = useRef(null);
  const captureCtxRef = useRef(null);
  const playbackCtxRef = useRef(null);
  const streamRef = useRef(null);
  const processorRef = useRef(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef(new Set());

  const appendTranscript = (role, text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && Date.now() - (last.ts || 0) < 2500) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim(), ts: Date.now() },
        ];
      }
      return [...prev, { id: `${Date.now()}-${Math.random()}`, role, text: clean, ts: Date.now() }];
    });
  };

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    if (playbackCtxRef.current) {
      nextStartTimeRef.current = playbackCtxRef.current.currentTime;
    }
  };

  const schedulePcmAudio = (base64Data) => {
    try {
      if (!playbackCtxRef.current) {
        playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
        nextStartTimeRef.current = playbackCtxRef.current.currentTime;
      }
      const ctx = playbackCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const float32 = base64Pcm16ToFloat32(base64Data);
      const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
      audioBuffer.copyToChannel(float32, 0);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime + 0.015);
      source.start(startAt);
      nextStartTimeRef.current = startAt + audioBuffer.duration;
      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
      };
    } catch (err) {
      console.warn('Voice audio playback error:', err);
    }
  };

  const cleanupResources = () => {
    stopPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (captureCtxRef.current) {
      captureCtxRef.current.close().catch(() => {});
      captureCtxRef.current = null;
    }
    if (playbackCtxRef.current) {
      playbackCtxRef.current.close().catch(() => {});
      playbackCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  };

  const disconnectSession = () => {
    cleanupResources();
    setMicActive(false);
    setStatus('disconnected');
  };

  useEffect(() => {
    if (!open) {
      cleanupResources();
    }
    return () => cleanupResources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const startLiveSession = async ({ withMic = true } = {}) => {
    if (!authToken) {
      setErrorText('Sign in first to start a live voice intake session.');
      return;
    }
    disconnectSession();
    setErrorText('');
    setStatus('connecting');

    try {
      if (withMic && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
          });
          streamRef.current = stream;
          const capCtx = new AudioContext({ sampleRate: 16000 });
          captureCtxRef.current = capCtx;
          const source = capCtx.createMediaStreamSource(stream);
          const processor = capCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (ev) => {
            if (wsRef.current?.readyState !== WebSocket.OPEN) return;
            const input = ev.inputBuffer.getChannelData(0);
            wsRef.current.send(JSON.stringify({ type: 'audio', data: float32ToPcm16Base64(input) }));
          };

          source.connect(processor);
          processor.connect(capCtx.destination);
          setMicActive(true);
        } catch {
          setErrorText('Microphone permission denied; text-to-voice live mode remains active.');
          setMicActive(false);
        }
      }

      // Use the API host when the frontend is deployed separately from the server (e.g. on Vercel).
      const apiBase = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
      const target = apiBase ? new URL(apiBase) : window.location;
      const proto = target.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${target.host}/live?token=${encodeURIComponent(authToken)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'audio' && msg.data) {
            schedulePcmAudio(msg.data);
          } else if (msg.type === 'input_transcript') {
            appendTranscript('user', msg.text);
          } else if (msg.type === 'output_transcript') {
            appendTranscript('assistant', msg.text);
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
          } else if (msg.type === 'error') {
            setErrorText(msg.message || 'Live voice session encountered an error.');
            setStatus('error');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorText('Unable to reach live voice WebSocket.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
        setMicActive(false);
      };
    } catch (err) {
      setErrorText(err?.message || 'Failed to initialize live session.');
      setStatus('error');
    }
  };

  const sendTextTurn = () => {
    const clean = textDraft.trim();
    if (!clean || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setTextDraft('');
    appendTranscript('user', clean);
    wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
  };

  const userTranscriptSummary = transcript
    .filter((m) => m.role === 'user')
    .map((m) => m.text)
    .join(' ')
    .trim();

  if (!open) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 w-full max-w-[420px] bg-white border-l border-zinc-200 shadow-2xl z-50 flex flex-col"
      role="dialog"
      aria-label="Live Voice Copilot"
    >
      <div className="h-14 px-4 border-b border-zinc-200 bg-[#1b2430] text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Radio size={16} className={status === 'live' ? 'text-emerald-400 animate-pulse' : 'text-zinc-400'} />
          <div>
            <p className="text-sm font-semibold leading-none">Live Voice Copilot</p>
            <p className="text-[11px] text-zinc-300 mt-0.5 capitalize">
              {status === 'live' ? (micActive ? 'Live mic streaming' : 'Live connected (text)') : status}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice copilot"
          className="h-8 w-8 rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      <div className="p-4 border-b border-zinc-200 bg-zinc-50 flex items-center gap-2">
        {status !== 'live' && status !== 'connecting' ? (
          <button
            type="button"
            onClick={() => startLiveSession({ withMic: true })}
            className="btn-green flex-1 h-10 text-xs"
          >
            <Mic size={14} />
            Start Live Voice Session
          </button>
        ) : (
          <button
            type="button"
            onClick={disconnectSession}
            className="flex-1 h-10 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <PhoneOff size={14} />
            End Voice Session
          </button>
        )}
        <span
          className={`h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${
            micActive
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-white border-zinc-200 text-zinc-500'
          }`}
        >
          {micActive ? <Mic size={13} /> : <MicOff size={13} />}
          {micActive ? 'Mic On' : 'Mic Off'}
        </span>
      </div>

      {errorText && (
        <div role="alert" className="mx-4 mt-3 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
          {errorText}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f8fafc]">
        {transcript.map((item) => (
          <div key={item.id} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                item.role === 'user'
                  ? 'bg-[#1b2430] text-white'
                  : 'bg-white text-zinc-800 border border-zinc-200'
              }`}
            >
              <p className="text-[10px] font-mono uppercase opacity-65 mb-0.5">
                {item.role === 'user' ? 'Field Coordinator' : 'Voice Copilot'}
              </p>
              <p>{item.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3.5 border-t border-zinc-200 bg-white space-y-2.5 shrink-0">
        {userTranscriptSummary && onSendTranscriptToIntake && (
          <button
            type="button"
            onClick={() => onSendTranscriptToIntake(userTranscriptSummary)}
            className="btn-periwinkle w-full h-9 text-xs"
          >
            <Sparkles size={13} />
            Use spoken transcript in AI Intake
          </button>
        )}
        <div className="flex items-center gap-2">
          <input
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendTextTurn()}
            disabled={status !== 'live'}
            placeholder={status === 'live' ? 'Send text to live copilot...' : 'Start session to speak or type...'}
            aria-label="Live copilot text message"
            className="flex-1 h-10 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
          />
          <button
            type="button"
            onClick={sendTextTurn}
            disabled={status !== 'live' || !textDraft.trim()}
            aria-label="Send message to live copilot"
            className="btn-accent h-10 w-10 shrink-0"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
