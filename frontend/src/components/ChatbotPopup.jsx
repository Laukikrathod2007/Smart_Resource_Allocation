import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { MessageCircle, Send, X } from 'lucide-react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8000`;
const api = axios.create({ baseURL: apiBaseUrl, timeout: 20000 });

export default function ChatbotPopup({ open, onToggle, onIncidentLogged }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, sender: 'bot', text: 'Hi, share a community need in plain text and I will log it to the dashboard.' },
  ]);

  const canSend = useMemo(() => text.trim().length > 0 && !sending, [text, sending]);

  const sendMessage = async () => {
    if (!canSend) return;
    const payloadText = text.trim();
    setText('');
    setMessages((prev) => [...prev, { id: Date.now(), sender: 'user', text: payloadText }]);
    setSending(true);
    try {
      // The popup is only shown to signed-in coordinators, so it uses their token.
      // The server-to-server chatbot secret is never shipped to the browser.
      const token = localStorage.getItem('auth_token');
      if (!token) throw new Error('Please sign in to log a need.');
      const res = await api.post('/report', { text: payloadText }, { headers: { Authorization: `Bearer ${token}` } });
      onIncidentLogged?.();
      const d = res.data;
      const people = d.people_known ? `${d.people_affected} people` : 'people count not stated';
      const assigned = d.assigned_volunteer_id ? 'volunteer assigned' : 'waiting for a coordinator (no location)';
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: `Need #${d.incident_id} logged. Type: ${d.type}, urgency ${d.severity}/10, ${people}, ${assigned}.`,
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
        onClick={onToggle}
        className="fixed bottom-8 right-8 h-14 w-14 rounded-full bg-emerald-500 text-white shadow-2xl flex items-center justify-center hover:bg-emerald-600 transition-all z-40"
        title="Open community chatbot"
      >
        <MessageCircle size={24} />
      </button>
      {open && (
        <div className="fixed bottom-24 right-8 w-[360px] max-w-[92vw] h-[520px] rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl z-40 flex flex-col overflow-hidden">
          <div className="h-14 px-4 border-b border-slate-700 bg-emerald-600 text-white flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Smart Resource Community Chat</p>
              <p className="text-[11px] text-emerald-100">Need intake assistant</p>
            </div>
            <button onClick={onToggle} className="h-8 w-8 rounded-lg bg-emerald-500/40 flex items-center justify-center">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 p-3 space-y-2 overflow-y-auto bg-slate-950">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl text-sm ${
                    message.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-100 border border-slate-700'
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-slate-700 bg-slate-900">
            <div className="flex items-center gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Describe community need..."
                className="flex-1 h-11 rounded-xl border border-slate-700 bg-slate-800 text-slate-100 px-3 outline-none"
              />
              <button
                onClick={sendMessage}
                disabled={!canSend}
                className="h-11 w-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center disabled:opacity-50"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
