import React from 'react';
import { Bot, Zap, ShieldCheck, Activity } from 'lucide-react';

const AIAgentPage = ({ fieldReport, setFieldReport, isAgentRunning, onRunAgent, agentResult }) => {
  return (
    <div className="p-8 mt-10">
      <div className="flex flex-col gap-12 items-start">
        {/* Left Side: System Control */}
        <div className="w-full max-w-4xl">
          <div className="mb-10">
            <h1 className="text-4xl font-bold text-slate-100 tracking-tight flex items-center gap-4">
              AI Community Intake
              <span className="text-xs px-3 py-1 rounded-full bg-blue-600 text-white font-semibold">Live</span>
            </h1>
            <p className="text-slate-300 font-medium mt-2 leading-relaxed">
              Submit unstructured community reports and let AI convert them into actionable support requests for assignment.
            </p>
          </div>

          <div className="space-y-8">
            <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-300">
                  <Activity size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100 tracking-tight">Community Report Input</h3>
                  <p className="text-[11px] text-slate-300 font-medium mt-0.5">Ready to process report</p>
                </div>
              </div>

              <textarea
                value={fieldReport}
                onChange={(e) => setFieldReport(e.target.value)}
                placeholder='Example: "Medicine support needed near Ward 12. Around 35 families affected. Require food kits and temporary shelter support."'
                className="w-full min-h-[200px] bg-slate-800 border border-slate-700 rounded-xl p-6 text-sm focus:ring-2 focus:ring-blue-500/40 outline-none transition-all resize-none font-medium text-slate-100 leading-relaxed mb-6"
              />

              <button
                onClick={onRunAgent}
                disabled={isAgentRunning}
                className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-lg flex items-center justify-center gap-3 transition-all disabled:opacity-50"
              >
                <Zap size={18} className={isAgentRunning ? 'animate-pulse' : ''} />
                {isAgentRunning ? 'Processing...' : 'Run AI Intake'}
              </button>
              {agentResult && (
                <div
                  className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                    agentResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  {agentResult.text}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-6 flex items-start gap-4">
                  <div className="text-blue-600 mt-1">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-100 uppercase tracking-widest mb-1">Validation</h4>
                    <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
                      Checks for format, urgency plausibility, and assignment readiness.
                    </p>
                  </div>
               </div>
               <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-6 flex items-start gap-4">
                  <div className="text-blue-600 mt-1">
                    <Bot size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-100 uppercase tracking-widest mb-1">Extraction</h4>
                    <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
                      Extracts category, urgency, and people affected from plain language input.
                    </p>
                  </div>
               </div>
            </div>
          </div>
        </div>
        <div className="w-full max-w-4xl bg-slate-900/70 border border-slate-700 rounded-2xl p-7">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">User Data Flow (How to use AI Intake)</h2>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-4">
              <p className="text-xs text-cyan-300 uppercase tracking-wider">Step 1</p>
              <p className="text-slate-100 font-semibold mt-1">User Enters Community Report</p>
              <p className="text-slate-300 mt-1">Free-text need narrative entered by NGO coordinator.</p>
            </div>
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-4">
              <p className="text-xs text-cyan-300 uppercase tracking-wider">Step 2</p>
              <p className="text-slate-100 font-semibold mt-1">AI Extracts Structure</p>
              <p className="text-slate-300 mt-1">Type, urgency, people affected, and summary are extracted.</p>
            </div>
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-4">
              <p className="text-xs text-cyan-300 uppercase tracking-wider">Step 3</p>
              <p className="text-slate-100 font-semibold mt-1">Priority Is Computed</p>
              <p className="text-slate-300 mt-1">Priority score is normalized for consistent triage ranking.</p>
            </div>
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-4">
              <p className="text-xs text-cyan-300 uppercase tracking-wider">Step 4</p>
              <p className="text-slate-100 font-semibold mt-1">Dashboard + Assignment</p>
              <p className="text-slate-300 mt-1">The community need enters the queue and is ready for volunteer assignment.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIAgentPage;
