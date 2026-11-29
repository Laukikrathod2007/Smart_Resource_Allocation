import React from 'react';
import { Bot, Mic, ShieldCheck, Zap } from 'lucide-react';

const AIAgentPage = ({ fieldReport, setFieldReport, isAgentRunning, onRunAgent, agentResult, onOpenVoice }) => {
  return (
    <div className="p-6 lg:p-8 max-w-[1000px]">
      <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
            AI Community Intake
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Paste unstructured English, Hindi, Hinglish, or Marathi messages to extract structured needs and dispatch volunteers.
          </p>
        </div>
        {onOpenVoice && (
          <button type="button" onClick={onOpenVoice} className="btn-green h-9 px-3.5 text-xs shrink-0">
            <Mic size={14} />
            Live Voice Copilot
          </button>
        )}
      </div>

      <div className="saas-panel p-6 mb-6">
        <label htmlFor="ai-intake-input" className="block text-xs font-medium text-zinc-700 mb-2">
          Raw community report
        </label>
        <textarea
          id="ai-intake-input"
          value={fieldReport}
          onChange={(e) => setFieldReport(e.target.value)}
          placeholder='Example: "Medicine support needed near Ward 12. Around 35 families affected. Require food kits and temporary shelter support."'
          className="w-full min-h-[170px] bg-white border border-zinc-200 rounded-lg p-4 text-sm text-zinc-900 focus:border-zinc-900 outline-none resize-none leading-relaxed mb-4"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            Runs Gemini / LLM extraction first, with deterministic keyword fallback under 0.5 ms.
          </p>
          <button
            type="button"
            onClick={onRunAgent}
            disabled={isAgentRunning || !fieldReport.trim()}
            className="btn-accent h-10 px-5 text-xs shrink-0"
          >
            <Zap size={14} />
            {isAgentRunning ? 'Processing...' : 'Run AI Intake'}
          </button>
        </div>

        {agentResult && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              agentResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {agentResult.text}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="saas-panel p-5 flex items-start gap-3">
          <ShieldCheck size={18} className="text-zinc-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Strict validation</h2>
            <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
              Unknown people counts are recorded as not stated instead of guessing numbers.
            </p>
          </div>
        </div>
        <div className="saas-panel p-5 flex items-start gap-3">
          <Bot size={18} className="text-zinc-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Structured extraction</h2>
            <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
              Extracts category, urgency (1–10), people affected, and priority score automatically.
            </p>
          </div>
        </div>
      </div>

      <div className="saas-panel p-5">
        <h2 className="text-sm font-semibold text-zinc-900 mb-3">Intake pipeline stages</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            ['01. Raw message', 'Coordinator pastes plain-text request'],
            ['02. Structured extraction', 'Category, urgency, and headcount parsed'],
            ['03. Priority scoring', 'Urgency + log10(scale) normalized 1–100'],
            ['04. Auto dispatch', 'Best free volunteer matched within 50 km'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
              <p className="font-semibold text-zinc-900">{title}</p>
              <p className="text-zinc-600 mt-1 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AIAgentPage;
