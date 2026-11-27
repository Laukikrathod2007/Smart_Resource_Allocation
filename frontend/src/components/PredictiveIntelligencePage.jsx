import React, { useMemo } from 'react';

function Card({ children, className = '' }) {
  return <div className={`premium-panel p-5 ${className}`}>{children}</div>;
}

export default function PredictiveIntelligencePage({ riskZones = [], incidents = [] }) {
  const topRiskZones = useMemo(() => riskZones.slice(0, 3), [riskZones]);
  const recentIncidents = useMemo(
    () => [...incidents].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).slice(0, 6),
    [incidents]
  );

  return (
    <div className="p-8 mt-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white tracking-tight">Hotspot Analysis</h1>
        <p className="text-slate-300 mt-1">Where needs have clustered so far, on a ~5 km grid. This describes past reports; it is not a forecast.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="ring-1 ring-violet-400/40">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Top Hotspots</h2>
          <p className="text-sm text-slate-300 mb-4">Score = 2 x open needs + 0.5 x all needs + 2 x average urgency. Reports without a real location are excluded.</p>
          {topRiskZones.length === 0 && <p className="text-sm text-slate-400">No located needs yet.</p>}
          <div className="space-y-3">
            {topRiskZones.map((zone, idx) => (
              <div key={`pc-${idx}`} className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">Zone {idx + 1}</p>
                  <p className="text-sm font-bold text-violet-200">Risk {zone.risk_score}</p>
                </div>
                <p className="text-xs text-slate-200 mt-1">
                  {zone.latitude}, {zone.longitude} • {zone.open_count} open / {zone.incident_count} total • avg urgency {zone.severity_index}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="ring-1 ring-cyan-400/30">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Low Connectivity Readiness</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Reports can be queued offline and synchronized automatically when connectivity returns. This supports NGO field teams operating in low-network zones.
          </p>
          <ul className="mt-4 space-y-3 text-sm text-slate-200">
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-cyan-300" /><span>Offline report queue in browser storage</span></li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-cyan-300" /><span>Auto sync on reconnect</span></li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-cyan-300" /><span>Manual sync via top bar refresh</span></li>
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        <Card className="ring-1 ring-fuchsia-400/30">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Risk Zone Visual Explorer</h2>
          <p className="text-sm text-slate-300 mb-4">Visual breakdown of top-risk clusters by score and community-need concentration.</p>
          <div className="space-y-4">
            {topRiskZones.map((zone, idx) => (
              <div key={`vz-${idx}`} className="rounded-lg border border-slate-700 bg-slate-800/40 p-3">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="font-semibold text-slate-100">Zone {idx + 1}</span>
                  <span className="font-semibold text-fuchsia-200">Risk {zone.risk_score}</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-2 bg-gradient-to-r from-violet-500 to-fuchsia-400 rounded-full" style={{ width: `${Math.min(100, (Number(zone.risk_score || 0) / 30) * 100)}%` }} />
                </div>
                <p className="text-xs text-slate-200 mt-2">
                  {zone.latitude}, {zone.longitude} • {zone.incident_count} needs • urgency index {zone.severity_index}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="ring-1 ring-blue-400/30">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Predictive Zone Snapshot</h2>
          <div className="space-y-3 text-sm text-slate-200">
            {topRiskZones.map((zone, idx) => (
              <div key={`snapshot-${idx}`} className="rounded-lg bg-slate-800/60 border border-slate-700 p-3">
                <p className="font-semibold">Zone {idx + 1}</p>
                <p className="text-violet-200">Risk {zone.risk_score}</p>
                <p className="text-xs text-slate-300 mt-1">
                  {zone.latitude}, {zone.longitude} • {zone.incident_count} needs • urgency index {zone.severity_index}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-8">
        <Card className="ring-1 ring-emerald-400/30">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Recently Added Community Needs</h2>
          <div className="space-y-3">
            {recentIncidents.length === 0 && <p className="text-sm text-slate-400">No community needs added yet.</p>}
            {recentIncidents.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-100">#{item.id} • {item.type}</p>
                  <p className="text-xs text-slate-300">{String(item.status || '').replace('_', ' ')}</p>
                </div>
                <p className="text-xs text-slate-300 mt-1 line-clamp-1">{item.description}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
