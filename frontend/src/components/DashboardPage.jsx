import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardList, Users } from 'lucide-react';
import ImpactMetricsRow from './ImpactMetricsRow';
import ScatteredInputsCard from './ScatteredInputsCard';
import { formatPriority, normalizeStatus } from '../utils/triage';

function StatCard({ title, value, subtitle, icon }) {
  return (
    <div className="saas-card transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8d99f3]/70 hover:shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-500">{title}</p>
          <p className="text-3xl font-bold font-display text-zinc-900 mt-1.5 tracking-tight tabular-nums">{value}</p>
          <p className="text-xs text-zinc-500 mt-1">{subtitle}</p>
        </div>
        <div className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 flex items-center justify-center shrink-0">
          {icon}
        </div>
      </div>
    </div>
  );
}

const DashboardPage = ({ incidents, volunteers, stats, t, impactMetrics, onNavigateTab }) => {
  const categoryCount = useMemo(
    () =>
      incidents.reduce((acc, item) => {
        const category = (item.type || 'other').toLowerCase();
        acc[category] = (acc[category] || 0) + 1;
        return acc;
      }, {}),
    [incidents]
  );

  const severityCount = useMemo(
    () =>
      incidents.reduce(
        (acc, item) => {
          const s = Number(item.severity || 0);
          if (s >= 8) acc.critical += 1;
          else if (s >= 5) acc.high += 1;
          else if (s >= 3) acc.medium += 1;
          else acc.low += 1;
          return acc;
        },
        { critical: 0, high: 0, medium: 0, low: 0 }
      ),
    [incidents]
  );

  const recentIncidents = useMemo(
    () =>
      [...incidents]
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 6),
    [incidents]
  );

  const topPriority = useMemo(
    () => [...incidents].sort((a, b) => formatPriority(b.priority_score) - formatPriority(a.priority_score)).slice(0, 4),
    [incidents]
  );

  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
            {t('dashboard_title') || 'Impact Dashboard'}
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Unified view of community need intake, volunteer coordination, and measurable response outcomes.
          </p>
        </div>
        {onNavigateTab && (
          <button type="button" onClick={() => onNavigateTab('report')} className="btn-accent h-9 px-4 text-xs shrink-0">
            Log community need
          </button>
        )}
      </div>

      <ImpactMetricsRow impactMetrics={impactMetrics} />
      <ScatteredInputsCard />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title={t('total_incidents')}
          value={stats.totalIncidents}
          subtitle={`${Math.max(0, stats.totalIncidents - stats.resolved)} open support requests`}
          icon={<AlertTriangle size={17} />}
        />
        <StatCard
          title={t('field_personnel')}
          value={stats.activeVolunteers}
          subtitle={volunteers.length ? `${volunteers.length} registered volunteers` : 'Visible to coordinators'}
          icon={<Users size={17} />}
        />
        <StatCard
          title={t('success_rate')}
          value={stats.resolved}
          subtitle={`${stats.totalIncidents > 0 ? Math.round((stats.resolved / stats.totalIncidents) * 100) : 0}% request completion`}
          icon={<CheckCircle2 size={17} />}
        />
        <StatCard
          title={t('active_missions')}
          value={stats.inProgress}
          subtitle={`${stats.inProgress} active volunteer tasks`}
          icon={<ClipboardList size={17} />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="saas-panel p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-zinc-900">Recent community needs</h2>
            <span className="text-xs text-zinc-500">Latest 6 records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500 border-b border-zinc-200">
                  <th className="py-2.5 pr-4 font-medium">ID</th>
                  <th className="py-2.5 pr-4 font-medium">Category</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Urgency</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recentIncidents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-zinc-500">
                      No community need records yet. Use Report Community Need or AI Intake to log the first request.
                    </td>
                  </tr>
                )}
                {recentIncidents.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3 pr-4 font-mono text-xs font-medium text-zinc-900 tabular-nums">#{item.id}</td>
                    <td className="py-3 pr-4 capitalize text-zinc-800 font-medium">{item.type}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-zinc-700 tabular-nums">{item.severity}/10</td>
                    <td className="py-3 pr-4 capitalize text-xs text-zinc-600">{normalizeStatus(item.status)}</td>
                    <td className="py-3 text-right font-mono text-xs font-semibold text-[#ea4e35] tabular-nums">
                      {formatPriority(item.priority_score)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-4">Impact breakdown</h2>
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-zinc-500 mb-2.5">Urgency distribution</p>
              <div className="space-y-2 text-xs">
                {[
                  ['Critical (8–10)', severityCount.critical, 'text-red-700'],
                  ['High (5–7)', severityCount.high, 'text-amber-700'],
                  ['Medium (3–4)', severityCount.medium, 'text-sky-700'],
                  ['Low (1–2)', severityCount.low, 'text-zinc-600'],
                ].map(([label, count, color]) => (
                  <div key={label} className="flex items-center justify-between py-1 border-b border-zinc-100 last:border-b-0">
                    <span className="text-zinc-700">{label}</span>
                    <span className={`font-mono font-semibold tabular-nums ${color}`}>{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200">
              <p className="text-xs font-medium text-zinc-500 mb-2.5">Category mix</p>
              {Object.keys(categoryCount).length === 0 ? (
                <p className="text-xs text-zinc-400">No categories logged yet.</p>
              ) : (
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-zinc-700">
                  {Object.entries(categoryCount)
                    .slice(0, 8)
                    .map(([key, value]) => (
                      <span key={key} className="capitalize">
                        {key}: <strong className="font-mono tabular-nums text-zinc-900">{value}</strong>
                      </span>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <div className="saas-panel p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-zinc-900 mb-4">Urgent needs queue</h2>
          <div className="divide-y divide-zinc-100">
            {topPriority.length === 0 && (
              <p className="text-sm text-zinc-500 py-4">No urgent community needs in the queue.</p>
            )}
            {topPriority.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 capitalize truncate">
                    #{item.id} · {item.type} · <span className="text-zinc-500 font-normal">{normalizeStatus(item.status)}</span>
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5 truncate">{item.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-zinc-500">Priority</p>
                  <p className="text-base font-bold font-mono tabular-nums text-[#ea4e35]">
                    {formatPriority(item.priority_score)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="saas-panel p-5">
          <h2 className="text-sm font-semibold text-zinc-900 mb-4">Coordination workflows</h2>
          <ul className="space-y-3 text-xs text-zinc-600 leading-relaxed">
            <li className="pb-2.5 border-b border-zinc-100">
              Food distribution requests automatically rank nearby volunteers with food and logistics skills.
            </li>
            <li className="pb-2.5 border-b border-zinc-100">
              Medical needs prioritize urgency and population count for immediate coordinator triage.
            </li>
            <li>
              Every field task records offer, acceptance, and photo-verified closure timestamps.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
