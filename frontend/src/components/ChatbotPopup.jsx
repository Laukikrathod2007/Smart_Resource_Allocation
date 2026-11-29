import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { MessageCircle, Send, X } from 'lucide-react';
import { resolveApiBaseUrl } from '../utils/triage';

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
const api = axios.create({ baseURL: apiBaseUrl, timeout: 20000 });

export default function ChatbotPopup({ open, onToggle, onIncidentLogged }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, sender: 'bot', text: 'Share a community need in plain text and I will triage and log it to the console.' },
  ]);

  const canSend = useMemo(() => text.trim().length > 0 && !sending, [text, sending]);

  const sendMessage = async () => {
    if (!canSend) return;
    const payloadText = text.trim();
    setText('');
    setMessages((prev) => [...prev, { id: Date.now(), sender: 'user', text: payloadText }]);
    setSending(true);
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) throw new Error('Please sign in to log a need.');
      const res = await api.post('/report', { text: payloadText }, { headers: { Authorization: `Bearer ${token}` } });
      onIncidentLogged?.();
      const d = res.data;
      const people = d.people_known ? `${d.people_affected} people` : 'people count not stated';
      const assigned = d.assigned_volunteer_id ? 'volunteer offered' : 'queued for coordinator review';
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: `Need #${d.incident_id} logged · ${d.type} · urgency ${d.severity}/10 · ${people} · ${assigned}.`,
        },
      ]);
    } catch (error) {
      const rawDetail = error?.response?.data?.detail;
      const detail = typeof rawDetail === 'string' ? rawDetail : (error?.message || 'Unable to process community need.');
      setMessages((prev) => [...prev, { id: Date.now() + 2, sender: 'bot', text: `Error: ${detail}` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        className="fixed bottom-6 right-6 h-12 w-12 rounded-full bg-[#1b2430] hover:bg-[#273344] border border-[#b8c0ff]/50 text-white shadow-lg flex items-center justify-center transition-colors z-40"
        title="Quick intake assistant"
        aria-label="Toggle quick intake chat"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
      </button>
      {open && (
        <div
          className="fixed bottom-22 right-6 w-[360px] max-w-[92vw] h-[480px] rounded-2xl border border-zinc-200 bg-white shadow-xl z-40 flex flex-col overflow-hidden"
          role="dialog"
          aria-label="Quick intake assistant"
        >
          <div className="h-14 px-4 border-b border-zinc-200 bg-zinc-900 text-white flex items-center justify-between shrink-0">
            <div>
              <p className="text-sm font-semibold">Quick Intake Chat</p>
              <p className="text-[11px] text-zinc-400">Natural-language need logger</p>
            </div>
            <button
              type="button"
              onClick={onToggle}
              aria-label="Close chat"
              className="h-8 w-8 rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 p-3.5 space-y-2.5 overflow-y-auto bg-[#fafafa]">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed ${
                    message.sender === 'user'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-white text-zinc-800 border border-zinc-200'
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-zinc-200 bg-white shrink-0">
            <div className="flex items-center gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Describe community need..."
                aria-label="Community need message"
                className="flex-1 h-10 rounded-lg border border-zinc-200 bg-white text-zinc-900 px-3 text-sm outline-none focus:border-zinc-900"
              />
              <button
                type="button"
                onClick={sendMessage}
                disabled={!canSend}
                aria-label="Send message"
                className="btn-accent h-10 w-10 shrink-0"
              >
                <Send size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
