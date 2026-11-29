import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function ScatteredInputsCard() {
  const sources = [
    'WhatsApp messages',
    'Paper survey digitized',
    'Field worker reports',
    'Manual forms',
  ];

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">Intake pipeline</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Community requests from multiple channels normalize into one assignment queue.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center">
        {sources.map((source) => (
          <div key={source} className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs font-medium text-zinc-700">
            {source}
          </div>
        ))}
        <div className="rounded-lg border border-[#ea4e35]/30 bg-[#fff1ee] px-3.5 py-2.5 text-xs font-semibold text-[#c23b24] flex items-center justify-between gap-2">
          <span>Unified Needs Pipeline</span>
          <ArrowRight size={13} />
        </div>
      </div>
    </div>
  );
}
