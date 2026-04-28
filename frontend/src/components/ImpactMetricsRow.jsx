import React from 'react';

export default function ImpactMetricsRow({ impactMetrics }) {
  const cards = [
    ['Families Helped', impactMetrics?.familiesHelped ?? 0],
    ['Requests Resolved', impactMetrics?.requestsResolved ?? 0],
    ['Average Response Time', '2.4 hrs'],
    ['Volunteer Efficiency %', `${impactMetrics?.volunteerEfficiency ?? 0}%`],
    ['Areas Covered', impactMetrics?.areasCovered ?? 0],
    ['Pending Urgent Requests', impactMetrics?.pendingUrgentRequests ?? 0],
    ['Community Impact Score', impactMetrics?.communityImpactScore ?? 0],
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
      {cards.map(([label, value]) => (
        <div key={label} className="premium-panel p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
          <p className="text-2xl font-bold text-white mt-2">{value}</p>
        </div>
      ))}
    </div>
  );
}
