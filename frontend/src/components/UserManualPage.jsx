import React from 'react';
import { BookOpen, PlayCircle, MessageSquareText, ShieldCheck, Wrench } from 'lucide-react';

const steps = [
  {
    title: 'Log in and open impact dashboard',
    detail: 'Use your admin/NGO coordinator account and start from Impact Dashboard for live KPIs, active community needs, and task load.',
  },
  {
    title: 'Receive community need from WhatsApp or report page',
    detail: 'Incoming WhatsApp messages and manual reports both create community needs in the same coordination pipeline.',
  },
  {
    title: 'Assign volunteers',
    detail: 'Go to Active Tasks, choose a community need + available volunteer, then track status as Assigned, In Progress, and Resolved.',
  },
  {
    title: 'Monitor impact',
    detail: 'Use Map, Impact Metrics, and Analytics to monitor coverage, response speed, and closure performance.',
  },
];

const troubleshooting = [
  'If WhatsApp reports do not appear, verify cloud tunnel is running and webhook URL is active.',
  'If chatbot returns unauthorized, ensure frontend and backend secrets match.',
  'If dashboard looks stale, click Sync and confirm backend service is running.',
];

const taskProofFlow = [
  'After-action photo showing completed work',
  'Brief completion notes and any follow-up requirements',
  'Validates completion through photo comparison and GPS verification',
  'Updates reporter reliability score',
  'Marks community need as resolved with timestamp and volunteer credit',
];

export default function UserManualPage() {
  return (
    <div className="p-8 mt-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-100 tracking-tight">User Manual</h1>
        <p className="text-slate-300 mt-1">Quick operating guide for NGO teams and coordinators.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-slate-900/75 border border-slate-700 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <PlayCircle size={18} className="text-blue-300" />
              <h2 className="text-lg font-semibold text-slate-100">Quick Start</h2>
            </div>
            <div className="space-y-4">
              {steps.map((step, idx) => (
                <div key={step.title} className="border border-slate-700 rounded-lg p-4 bg-slate-800/60">
                  <div className="text-xs text-blue-300 font-semibold mb-1">Step {idx + 1}</div>
                  <h3 className="font-semibold text-slate-100">{step.title}</h3>
                  <p className="text-sm text-slate-300 mt-1 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-slate-900/75 border border-slate-700 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Wrench size={18} className="text-blue-300" />
              <h2 className="text-lg font-semibold text-slate-100">Troubleshooting</h2>
            </div>
            <ul className="space-y-3">
              {troubleshooting.map((item) => (
                <li key={item} className="text-sm text-slate-300 flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-slate-900/75 border border-slate-700 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck size={18} className="text-emerald-300" />
              <h2 className="text-lg font-semibold text-slate-100">F. Task &amp; Proof Module</h2>
            </div>
            <p className="text-sm text-slate-300 mb-4">
              Goal: Close the accountability loop with verifiable proof of support delivery.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                <p className="text-xs uppercase tracking-wider text-cyan-300 font-semibold mb-2">Volunteer Submission</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  <li>- After-action photo showing completed work</li>
                  <li>- Brief completion notes and follow-up requirements</li>
                </ul>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                <p className="text-xs uppercase tracking-wider text-cyan-300 font-semibold mb-2">System Processing</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  <li>- Photo + GPS verification checks</li>
                  <li>- Reporter reliability score update</li>
                  <li>- Community need closure with timestamp and volunteer credit</li>
                </ul>
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-xs uppercase tracking-wider text-emerald-300 font-semibold mb-2">Flow Graph</p>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs text-slate-200">
                {taskProofFlow.map((step, idx) => (
                  <div key={step} className="rounded-md bg-slate-900/70 border border-slate-700 p-2">
                    <p className="text-[10px] text-slate-400">Node {idx + 1}</p>
                    <p>{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="bg-slate-900/75 border border-slate-700 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={18} className="text-blue-300" />
              <h2 className="text-base font-semibold text-slate-100">Role Access</h2>
            </div>
            <div className="space-y-3 text-sm text-slate-300">
              <p><strong>Admin</strong>: full access (seed, write, assign, resolve).</p>
              <p><strong>NGO Coordinator</strong>: report, assign, update status, monitor operations.</p>
              <p><strong>Viewer</strong>: read-only dashboards, map, and analytics.</p>
            </div>
          </section>

          <section className="bg-slate-900/75 border border-slate-700 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquareText size={18} className="text-blue-300" />
              <h2 className="text-base font-semibold text-slate-100">WhatsApp Flow</h2>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Twilio Sandbox receives a message, webhook validates signature, AI extracts community-need details, and the request is inserted into the same dashboard queue.
            </p>
          </section>

          <section className="bg-blue-900/20 border border-blue-500/40 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck size={18} className="text-blue-300" />
              <h2 className="text-base font-semibold text-blue-200">Security Notes</h2>
            </div>
            <p className="text-sm text-blue-100/80 leading-relaxed">
              Keep API keys and tokens in `.env` only. Do not share secrets in chat, screenshots, or public repos.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

