import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Download, ListChecks, MapPin, Users } from 'lucide-react';

const CHANNEL_LABELS = { web: 'Web form', chatbot: 'Chatbot', whatsapp: 'WhatsApp' };
const CHANNEL_COLORS = { web: 'bg-zinc-900', chatbot: 'bg-sky-600', whatsapp: 'bg-[#ea4e35]' };

const fmtMin = (v) => (v == null ? '—' : v < 120 ? `${v} min` : `${(v / 60).toFixed(1)} hrs`);

const AnalyticsPage = ({ impactMetrics, pilotMetrics, onExportCsv }) => {
  const hours = impactMetrics?.medianResolutionHours;
  const stats = [
    { label: 'People reached', value: String(impactMetrics?.peopleReached ?? 0), sub: 'Stated counts on resolved needs', icon: <Users size={16} /> },
    { label: 'Requests resolved', value: String(impactMetrics?.requestsResolved ?? 0), sub: 'Closed with status resolved', icon: <CheckCircle2 size={16} /> },
    { label: 'Resolution rate', value: `${impactMetrics?.resolutionRate ?? 0}%`, sub: 'Resolved / total requests', icon: <ListChecks size={16} /> },
    { label: 'Median resolve time', value: hours == null ? '—' : `${hours} hrs`, sub: `${impactMetrics?.completedTasks ?? 0} completed tasks`, icon: <Clock size={16} /> },
    { label: 'Areas covered', value: String(impactMetrics?.areasCovered ?? 0), sub: 'Distinct ~1 km cells with location', icon: <MapPin size={16} /> },
    { label: 'Open urgent requests', value: String(impactMetrics?.pendingUrgentRequests ?? 0), sub: 'Urgency 8+ and still open', icon: <AlertTriangle size={16} /> },
  ];

  const channels = Object.entries(impactMetrics?.byChannel || {});
  const channelTotal = channels.reduce((sum, [, n]) => sum + n, 0);

  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">Impact Analytics</h1>
        <p className="text-sm text-zinc-600 mt-1">All metrics computed directly from stored requests and task timestamps.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {stats.map((stat) => (
          <div key={stat.label} className="saas-card flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-zinc-500">{stat.label}</p>
              <p className="text-2xl font-bold font-display text-zinc-900 mt-1.5 tabular-nums">{stat.value}</p>
              <p className="text-xs text-zinc-500 mt-1">{stat.sub}</p>
            </div>
            <div className="w-9 h-9 rounded-lg border border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-700 shrink-0">
              {stat.icon}
            </div>
          </div>
        ))}
      </div>

      {pilotMetrics && (
        <div className="saas-panel p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Response time medians</h2>
              <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                Measured across {pilotMetrics.requests} requests from intake timestamp to resolution.
              </p>
            </div>
            {onExportCsv && (
              <button type="button" onClick={onExportCsv} className="btn-outline h-9 px-3.5 text-xs shrink-0">
                <Download size={14} />
                Download CSV
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['To first volunteer offer', fmtMin(pilotMetrics.median_minutes_to_first_offer)],
              ['To volunteer acceptance', fmtMin(pilotMetrics.median_minutes_to_accept)],
              ['To resolved', fmtMin(pilotMetrics.median_minutes_to_resolve)],
              ['Needed a handover', `${pilotMetrics.requests_needing_handover} of ${pilotMetrics.requests}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="text-xs text-zinc-500">{label}</p>
                <p className="text-xl font-bold font-display text-zinc-900 tabular-nums mt-1">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="saas-panel p-6 max-w-xl">
        <h2 className="text-sm font-semibold text-zinc-900 mb-4">Request sources</h2>
        {channelTotal === 0 ? (
          <p className="text-sm text-zinc-500">No requests logged yet.</p>
        ) : (
          <div className="space-y-3.5">
            {channels.map(([channel, count]) => (
              <div key={channel}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-zinc-700 font-medium">{CHANNEL_LABELS[channel] || channel}</span>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">{count}</span>
                </div>
                <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-2 ${CHANNEL_COLORS[channel] || 'bg-zinc-500'}`}
                    style={{ width: `${(count / channelTotal) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AnalyticsPage;
