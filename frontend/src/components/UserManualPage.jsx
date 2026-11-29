import React from 'react';
import { BookOpen, MessageSquareText, PlayCircle, ShieldCheck, Wrench } from 'lucide-react';

const steps = [
  {
    title: 'Sign in and open Impact Dashboard',
    detail: 'Use your coordinator or admin account to review active community needs, volunteer availability, and current completion metrics.',
  },
  {
    title: 'Capture community needs via web or WhatsApp',
    detail: 'Inbound WhatsApp reports, chatbot messages, and manual form submissions all enter the same deduplicated coordination queue.',
  },
  {
    title: 'Assign matched volunteers',
    detail: 'Open Active Tasks to pair an open need with an available volunteer, or let automated sequential offers dispatch by skill and proximity.',
  },
  {
    title: 'Verify delivery and track metrics',
    detail: 'Collect after-action photo proof to close tasks cleanly and review response medians on Impact Analytics.',
  },
];

const troubleshooting = [
  'If WhatsApp reports do not appear, confirm the webhook signature setting and endpoint configuration.',
  'If an intake submission fails while offline, look for the queued indicator in the header bar; reports flush automatically on reconnect.',
  'If workspace metrics appear stale, click Refresh in the top utility bar to force an immediate sync.',
];

const taskProofFlow = [
  'After-action photo showing completed work',
  'Brief completion notes and follow-up details',
  'Photo magic-byte and optional GPS check',
  'Volunteer reliability score update',
  'Need marked resolved with audit timestamp',
];

export default function UserManualPage() {
  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">User Manual</h1>
        <p className="text-sm text-zinc-600 mt-1">Operating guide for NGO coordinators, field dispatchers, and viewers.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="saas-panel p-6">
            <div className="flex items-center gap-2 mb-4">
              <PlayCircle size={17} className="text-[#ea4e35]" />
              <h2 className="text-base font-semibold text-zinc-900">Quick Start</h2>
            </div>
            <div className="space-y-3">
              {steps.map((step, idx) => (
                <div key={step.title} className="border border-zinc-200 rounded-lg p-4 bg-zinc-50/70">
                  <div className="text-[11px] font-mono font-semibold text-[#ea4e35] mb-1">STEP 0{idx + 1}</div>
                  <h3 className="text-sm font-semibold text-zinc-900">{step.title}</h3>
                  <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="saas-panel p-6">
            <div className="flex items-center gap-2 mb-4">
              <Wrench size={17} className="text-zinc-700" />
              <h2 className="text-base font-semibold text-zinc-900">Troubleshooting</h2>
            </div>
            <ul className="space-y-2.5">
              {troubleshooting.map((item) => (
                <li key={item} className="text-sm text-zinc-600 flex items-start gap-2.5 leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-zinc-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="saas-panel p-6">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck size={17} className="text-emerald-600" />
              <h2 className="text-base font-semibold text-zinc-900">Task &amp; Proof Verification</h2>
            </div>
            <p className="text-sm text-zinc-600 mb-4">
              Closes the accountability loop with verifiable photo and completion records before marking a community need resolved.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">Volunteer Submission</p>
                <ul className="space-y-1.5 text-xs text-zinc-700">
                  <li>· After-action photo (JPEG, PNG, or WebP up to 5 MB)</li>
                  <li>· Completion notes and follow-up requirements</li>
                </ul>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">System Processing</p>
                <ul className="space-y-1.5 text-xs text-zinc-700">
                  <li>· Upload validation and optional GPS attachment</li>
                  <li>· Volunteer reliability score update</li>
                  <li>· Timestamped closure and metric rollup</li>
                </ul>
              </div>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-[#f6ebe4]/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-700 mb-2.5">Verification Pipeline</p>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs text-zinc-800">
                {taskProofFlow.map((step, idx) => (
                  <div key={step} className="rounded-md bg-white border border-zinc-200 p-2.5">
                    <p className="text-[10px] font-mono text-zinc-400 mb-0.5">0{idx + 1}</p>
                    <p className="leading-snug">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="saas-panel p-6">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={17} className="text-zinc-700" />
              <h2 className="text-sm font-semibold text-zinc-900">Role Access</h2>
            </div>
            <div className="space-y-3 text-xs text-zinc-600 leading-relaxed">
              <p><strong className="text-zinc-900">Admin:</strong> Full access to report, assign, verify proof, and export pilot data.</p>
              <p><strong className="text-zinc-900">Coordinator:</strong> Report needs, dispatch volunteers, update statuses, and monitor operations.</p>
              <p><strong className="text-zinc-900">Viewer:</strong> Read-only access to dashboards, map markers, and aggregate analytics.</p>
            </div>
          </section>

          <section className="saas-panel p-6">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquareText size={17} className="text-zinc-700" />
              <h2 className="text-sm font-semibold text-zinc-900">WhatsApp Intake Flow</h2>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Inbound messages validate webhook signatures, extract structured need metadata in English, Hindi, Hinglish, or Marathi, and queue tasks for sequential volunteer offers.
            </p>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-zinc-900 text-white p-6">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck size={17} className="text-[#ea4e35]" />
              <h2 className="text-sm font-semibold">Security &amp; Privacy</h2>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              API secrets remain strictly on the server. Volunteer coordinates are restricted to coordinators and admins, and CSV exports strip all personal identifiers.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
