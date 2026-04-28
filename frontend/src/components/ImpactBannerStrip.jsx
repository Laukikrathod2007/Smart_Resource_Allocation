import React from 'react';

export default function ImpactBannerStrip() {
  const items = [
    'Avg response reduced by 62%',
    '300+ volunteers coordinated',
    '1200+ people impacted',
    'AI triage in seconds',
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-8">
      {items.map((item) => (
        <div
          key={item}
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-200"
        >
          {item}
        </div>
      ))}
    </div>
  );
}
