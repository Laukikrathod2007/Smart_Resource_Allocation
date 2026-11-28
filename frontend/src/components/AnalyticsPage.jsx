import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, Users, MapPin, ListChecks } from 'lucide-react';

const CHANNEL_LABELS = { web: 'Web form', chatbot: 'Chatbot', whatsapp: 'WhatsApp' };
const CHANNEL_COLORS = { web: 'bg-blue-500', chatbot: 'bg-violet-500', whatsapp: 'bg-emerald-500' };

// All values come from stored records via GET /stats and the incidents list. Nothing is mocked.
const fmtMin = (v) => (v == null ? '-' : v < 120 ? `${v} min` : `${(v / 60).toFixed(1)} hrs`);

const AnalyticsPage = ({ impactMetrics, pilotMetrics, onExportCsv }) => {
  const hours = impactMetrics?.medianResolutionHours;
  const stats = [
    { label: 'People Reached', value: String(impactMetrics?.peopleReached ?? 0), sub: 'Sum of stated counts on resolved needs', icon: <Users />, color: 'bg-indigo-600' },
    { label: 'Requests Resolved', value: String(impactMetrics?.requestsResolved ?? 0), sub: 'Closed with status resolved', icon: <CheckCircle2 />, color: 'bg-emerald-500' },
    { label: 'Resolution Rate', value: `${impactMetrics?.resolutionRate ?? 0}%`, sub: 'Resolved / all needs', icon: <ListChecks />, color: 'bg-blue-500' },
    { label: 'Median Time to Resolve', value: hours == null ? '-' : `${hours} hrs`, sub: `Across ${impactMetrics?.completedTasks ?? 0} completed tasks`, icon: <Clock />, color: 'bg-orange-500' },
    { label: 'Areas Covered', value: String(impactMetrics?.areasCovered ?? 0), sub: 'Distinct ~1 km cells with a located need', icon: <MapPin />, color: 'bg-cyan-500' },
    { label: 'Open Urgent Requests', value: String(impactMetrics?.pendingUrgentRequests ?? 0), sub: 'Urgency 8+ and not closed', icon: <AlertTriangle />, color: 'bg-rose-500' },
  ];

  const channels = Object.entries(impactMetrics?.byChannel || {});
  const channelTotal = channels.reduce((sum, [, n]) => sum + n, 0);

  return (
    <div className="p-8 mt-10">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-100">Impact Analytics</h2>
        <p className="text-sm text-slate-300 mt-1 font-medium">Counts computed from stored requests and tasks.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
        {stats.map((stat) => (
          <div key={stat.label} className="stat-card flex items-center gap-4">
            <div className={`w-12 h-12 ${stat.color} rounded-xl flex items-center justify-center text-white`}>
              {React.cloneElement(stat.icon, { size: 20 })}
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{stat.label}</p>
              <h3 className="text-2xl font-bold text-slate-100 leading-tight">{stat.value}</h3>
              <p className="text-[10px] text-slate-400 font-medium">{stat.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {pilotMetrics && (
        <div className="bg-slate-900/70 p-6 rounded-xl border border-slate-700 shadow-sm mb-8">
          <div className="flex items-center justify-between mb-4 gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-tight">Response times</h3>
              <p className="text-xs text-slate-400 mt-1">
                Medians from {pilotMetrics.requests} requests, timed from when each arrived. Compare these with your
                pre-pilot baseline (docs/PILOT.md).
              </p>
            </div>
            {onExportCsv && (
              <button onClick={onExportCsv} className="h-9 px-3 rounded-lg border border-slate-600 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 shrink-0">
                Download CSV
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            {[
              ['To first volunteer offer', fmtMin(pilotMetrics.median_minutes_to_first_offer)],
              ['To a volunteer accepting', fmtMin(pilotMetrics.median_minutes_to_accept)],
              ['To resolved', fmtMin(pilotMetrics.median_minutes_to_resolve)],
              ['Needed a handover', `${pilotMetrics.requests_needing_handover} of ${pilotMetrics.requests}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="text-xl font-semibold text-white mt-1">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-slate-900/70 p-6 rounded-xl border border-slate-700 shadow-sm max-w-xl">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-1.5 h-4 bg-blue-600 rounded-full" />
          <h3 className="text-sm font-bold text-slate-100 uppercase tracking-tight">Request Sources</h3>
        </div>
        {channelTotal === 0 && <p className="text-sm text-slate-400">No requests yet.</p>}
        <div className="space-y-3">
          {channels.map(([channel, count]) => (
            <div key={channel}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">{CHANNEL_LABELS[channel] || channel}</span>
                <span className="font-bold text-slate-100">{count}</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-2 ${CHANNEL_COLORS[channel] || 'bg-slate-500'}`} style={{ width: `${(count / channelTotal) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
