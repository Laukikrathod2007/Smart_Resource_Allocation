import React, { useMemo } from 'react';
import { normalizeStatus } from '../utils/triage';

export default function PredictiveIntelligencePage({ riskZones = [], incidents = [] }) {
  const topRiskZones = useMemo(() => riskZones.slice(0, 6), [riskZones]);
  const recentIncidents = useMemo(
    () => [...incidents].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).slice(0, 6),
    [incidents]
  );

  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">Hotspot Analysis</h1>
        <p className="text-sm text-zinc-600 mt-1">
          Historical clustering of located requests on a ~5 km spatial grid. Reports without verified coordinates are excluded.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-1">Top hotspots</h2>
          <p className="text-xs text-zinc-500 mb-4">
            Score = 2 x open needs + 0.5 x total needs + 2 x average urgency.
          </p>
          {topRiskZones.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">No located community needs logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {topRiskZones.map((zone, idx) => (
                <div key={`pc-${idx}`} className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-zinc-900">Zone {idx + 1}</p>
                    <p className="text-xs font-mono font-semibold text-[#ea4e35] tabular-nums">
                      Score {zone.risk_score}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-600 mt-1 font-mono tabular-nums">
                    {zone.latitude}, {zone.longitude} · {zone.open_count} open / {zone.incident_count} total · avg urgency {zone.severity_index}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-1">Low-connectivity offline queue</h2>
          <p className="text-xs text-zinc-600 leading-relaxed mb-4">
            Field teams operating in intermittent coverage can submit reports offline; requests queue in browser storage and sync automatically on reconnect.
          </p>
          <ul className="space-y-2.5 text-xs text-zinc-700">
            <li className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              Queued requests stored locally in browser storage
            </li>
            <li className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              Automatic replay when network connectivity returns
            </li>
            <li className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              Manual sync available from the top workspace bar
            </li>
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-4">Cluster concentration</h2>
          {topRiskZones.length === 0 ? (
            <p className="text-sm text-zinc-500">No spatial clusters available yet.</p>
          ) : (
            <div className="space-y-3.5">
              {topRiskZones.map((zone, idx) => (
                <div key={`vz-${idx}`}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-zinc-800">
                      Zone {idx + 1} ({zone.latitude}, {zone.longitude})
                    </span>
                    <span className="font-mono font-semibold text-zinc-900 tabular-nums">{zone.risk_score}</span>
                  </div>
                  <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className="h-2 bg-[#ea4e35] rounded-full"
                      style={{ width: `${Math.min(100, (Number(zone.risk_score || 0) / 30) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-4">Recently added needs</h2>
          {recentIncidents.length === 0 ? (
            <p className="text-sm text-zinc-500">No community needs added yet.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {recentIncidents.map((item) => (
                <div key={item.id} className="py-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <p className="font-semibold text-zinc-900 capitalize">
                      #{item.id} · {item.type}
                    </p>
                    <p className="text-zinc-500 capitalize">{normalizeStatus(item.status)}</p>
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5 truncate">{item.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
