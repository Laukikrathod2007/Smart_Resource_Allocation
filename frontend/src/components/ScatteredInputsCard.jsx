import React from 'react';

export default function ScatteredInputsCard() {
  const sources = [
    'WhatsApp messages',
    'Paper survey digitized',
    'Field worker reports',
    'Manual forms',
  ];

  return (
    <div className="premium-panel p-5 mb-8">
      <h3 className="text-lg font-semibold text-white">Scattered Inputs Unified</h3>
      <p className="text-sm text-slate-300 mt-2">
        Community information from multiple channels is brought into one platform for faster action.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mt-5">
        {sources.map((source) => (
          <div key={source} className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-200">
            {source}
          </div>
        ))}
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3 text-sm font-semibold text-cyan-200">
          Unified Needs Pipeline
        </div>
      </div>
    </div>
  );
}
