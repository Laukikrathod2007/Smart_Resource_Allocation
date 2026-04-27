import React, { useState } from 'react';
import { Send, User, MapPin, Camera, Check, ShieldCheck, Activity, Info } from 'lucide-react';
import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8000`;
const chatbotSecret = import.meta.env.VITE_CHATBOT_WEBHOOK_SECRET || '';
const api = axios.create({ baseURL: apiBaseUrl });

const WhatsAppSimulator = () => {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    { id: 1, text: "Strategic Resource Intake active. Please define the emergency payload.", sender: 'system', time: '12:00 PM' }
  ]);
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState(null); // 'validating', 'success', 'error'
  const [lastError, setLastError] = useState('');

  const handleSend = async () => {
    if (!message.trim()) return;

    const newMsg = { id: Date.now(), text: message, sender: 'user', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    setMessages([...messages, newMsg]);
    setMessage('');
    setIsSending(true);
    setStatus('validating');

    try {
      const lat = 19.07 + (Math.random() * 0.05);
      const lng = 72.87 + (Math.random() * 0.05);

      const token = localStorage.getItem('auth_token');
      const endpoint = token ? '/report' : '/chatbot/report';
      const requestConfig = token
        ? { headers: { Authorization: `Bearer ${token}` } }
        : (chatbotSecret ? { headers: { 'X-Chatbot-Secret': chatbotSecret } } : undefined);
      const response = await api.post(endpoint, {
        text: message,
        latitude: lat,
        longitude: lng,
        phone_number: "+919876543210"
      }, requestConfig);

      const incidentType = response.data.type || response.data?.type;
      const confidenceScore = response.data.priority_score || 0;
      const incidentId = response.data.incident_id || response.data.id;
      const aiSource = response.data.ai_source || 'platform-ai';

      setStatus('success');
      setLastError('');
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: `PAYLOAD_SIG: [VERIFIED]
Incident ID: #${incidentId}
Class: ${String(incidentType || 'general').toUpperCase()}
Priority Score: ${Number(confidenceScore).toFixed(2)}
AI Engine: ${String(aiSource).toUpperCase()}
Action: Incident auto-logged to dashboard pipeline.`,
        sender: 'system',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isTechnical: true
      }]);
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || 'Unable to submit report';
      setLastError(String(detail));
      setStatus('error');
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: `INTEGRITY_FAULT: [0x7A]
${detail}`,
        sender: 'system',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isTechnical: true
      }]);
    } finally {
      setIsSending(false);
      setTimeout(() => setStatus(null), 3000);
    }
  };

  return (
    <div className="w-full max-w-sm h-[720px] bg-white rounded-xl overflow-hidden shadow-modal border border-surface-container flex flex-col relative">
      {/* Module Header */}
      <div className="bg-white p-8 border-b border-surface-container flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary-container rounded-md flex items-center justify-center text-on-primary-container border border-primary-container/20">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-primary uppercase">Intake_Logic</h3>
            <div className="flex items-center gap-2">
               <div className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse"></div>
               <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Grid_Link_Active</p>
            </div>
          </div>
        </div>
        <button className="text-slate-300 hover:text-primary transition-colors">
          <Info size={20} />
        </button>
      </div>

      {/* Status Overlay */}
      {status && (
        <div className={`absolute top-28 left-1/2 -translate-x-1/2 px-6 py-2.5 rounded-md z-20 text-[9px] font-bold uppercase tracking-[0.2em] transition-all shadow-xl ${
          status === 'validating' ? 'bg-primary text-white animate-pulse' :
          status === 'success' ? 'bg-primary-container text-on-primary-container' : 'bg-error text-white'
        }`}>
          {status === 'validating' ? 'Analyzing_Payload' : status === 'success' ? 'Integrity_Verified' : 'Logic_Fault'}
        </div>
      )}
      {lastError && (
        <div className="absolute top-40 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-md z-20 text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200 max-w-[90%] truncate">
          {lastError}
        </div>
      )}

      {/* Message Flow */}
      <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-surface-low/50">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] p-5 rounded-md text-[13px] leading-relaxed shadow-ambient ${
              m.sender === 'user' 
                ? 'bg-primary text-white rounded-tr-none font-medium' 
                : m.isTechnical 
                   ? 'bg-primary-container/[0.03] text-primary rounded-tl-none border border-primary-container/10 font-mono text-[11px]'
                   : 'bg-white text-slate-600 rounded-tl-none border border-surface-container'
            }`}>
              <pre className="whitespace-pre-wrap font-inherit">
                {m.text}
              </pre>
              <div className="mt-4 flex items-center justify-end gap-2 text-[9px] opacity-30 font-bold uppercase tracking-widest">
                {m.time}
                {m.sender === 'user' && <Check size={10} />}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Input Module */}
      <div className="p-8 bg-white border-t border-surface-container">
        <div className="flex items-center gap-4 bg-surface-low rounded-md p-1.5 pl-6 border border-surface-container focus-within:border-primary-container transition-all">
          <input 
            type="text" 
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="PROBE_INCIDENT_PAYLOAD..."
            className="flex-1 bg-transparent border-none py-3 text-xs focus:ring-0 text-primary placeholder:text-slate-200 font-bold tracking-widest uppercase"
            disabled={isSending}
          />
          <button 
            onClick={handleSend}
            disabled={isSending || !message.trim()}
            className="w-12 h-12 bg-primary-container text-on-primary-container rounded-md flex items-center justify-center hover:scale-[1.05] active:scale-[0.95] transition-all disabled:opacity-30 disabled:grayscale shadow-lg shadow-primary-container/20"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppSimulator;
