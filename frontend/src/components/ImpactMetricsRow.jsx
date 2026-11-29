import React from 'react';

// Every value is counted from stored records (see GET /stats). No estimates.
export default function ImpactMetricsRow({ impactMetrics }) {
  const hours = impactMetrics?.medianResolutionHours;
  const cards = [
    ['People reached (reported)', impactMetrics?.peopleReached ?? 0],
    ['Requests resolved', impactMetrics?.requestsResolved ?? 0],
    ['Median time to resolve', hours == null ? 'No data yet' : `${hours} hrs`],
    ['Resolution rate', `${impactMetrics?.resolutionRate ?? 0}%`],
    ['Areas covered', impactMetrics?.areasCovered ?? 0],
    ['Open urgent requests', impactMetrics?.pendingUrgentRequests ?? 0],
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 bg-white border border-zinc-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-zinc-200 mb-6 overflow-hidden">
      {cards.map(([label, value]) => (
        <div key={label} className="p-4">
          <p className="text-xs text-zinc-500 leading-snug">{label}</p>
          <p className="text-xl font-bold font-display text-zinc-900 mt-1.5 tabular-nums">{value}</p>
        </div>
      ))}
    </div>
  );
}
