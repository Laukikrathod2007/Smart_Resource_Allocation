import React from 'react';

// Every value is counted from stored records (see GET /stats). No estimates.
export default function ImpactMetricsRow({ impactMetrics }) {
  const hours = impactMetrics?.medianResolutionHours;
  const cards = [
    ['People Reached (reported)', impactMetrics?.peopleReached ?? 0],
    ['Requests Resolved', impactMetrics?.requestsResolved ?? 0],
    ['Median Time to Resolve', hours == null ? 'No data yet' : `${hours} hrs`],
    ['Resolution Rate', `${impactMetrics?.resolutionRate ?? 0}%`],
    ['Areas Covered', impactMetrics?.areasCovered ?? 0],
    ['Open Urgent Requests', impactMetrics?.pendingUrgentRequests ?? 0],
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
      {cards.map(([label, value]) => (
        <div key={label} className="premium-panel p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
          <p className="text-2xl font-bold text-white mt-2">{value}</p>
        </div>
      ))}
    </div>
  );
}
