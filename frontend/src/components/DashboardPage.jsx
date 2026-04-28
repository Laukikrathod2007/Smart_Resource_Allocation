import React, { useMemo } from 'react';
import { 
  AlertTriangle, 
  Users, 
  CheckCircle2, 
  ClipboardList 
} from 'lucide-react';
import ImpactBannerStrip from './ImpactBannerStrip';
import ImpactMetricsRow from './ImpactMetricsRow';
import ScatteredInputsCard from './ScatteredInputsCard';

function Card({ children, className = '' }) {
  return <div className={`premium-panel p-5 transition-all ${className}`}>{children}</div>;
}

function StatCard({ title, value, subtitle, icon, accent = 'text-blue-600 bg-blue-50' }) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[12px] font-semibold text-slate-400">{title}</p>
          <p className="text-4xl font-bold text-slate-100 mt-2 tracking-tight">{value}</p>
          <p className="text-[11px] text-slate-400 font-medium mt-1">{subtitle}</p>
        </div>
        <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${accent} shadow-sm`}>{icon}</div>
      </div>
    </Card>
  );
}

const DashboardPage = ({ incidents, volunteers, stats, riskZones = [], t, impactMetrics }) => {
  const safePriority = (value) => {
    const n = Number(value || 0);
    if (!Number.isFinite(n)) return 1;
    return Math.min(100, Math.max(1, Math.round(n)));
  };
  const categoryCount = useMemo(() => incidents.reduce((acc, item) => {
    const category = (item.type || 'other').toLowerCase();
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {}), [incidents]);
  
  const severityCount = useMemo(() => incidents.reduce((acc, item) => {
    const s = Number(item.severity || 0);
    if (s >= 8) acc.critical += 1;
    else if (s >= 5) acc.high += 1;
    else if (s >= 3) acc.medium += 1;
    else acc.low += 1;
    return acc;
  }, { critical: 0, high: 0, medium: 0, low: 0 }), [incidents]);

  const recentIncidents = useMemo(
    () =>
      [...incidents]
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 6),
    [incidents]
  );

  const topPriority = useMemo(
    () => [...incidents].sort((a, b) => safePriority(b.priority_score) - safePriority(a.priority_score)).slice(0, 3),
    [incidents]
  );

  return (
    <div className="p-8 mt-10">
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-white tracking-tight">Impact Dashboard</h1>
        <p className="text-slate-300 font-medium mt-1">Unified view of community need intake, volunteer coordination, and measurable response outcomes.</p>
      </div>

      <ImpactBannerStrip />
      <ImpactMetricsRow impactMetrics={impactMetrics} />
      <ScatteredInputsCard />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard 
          title={t('total_incidents')} 
          value={stats.totalIncidents} 
          subtitle={`${Math.max(0, stats.totalIncidents - stats.resolved)} pending support requests`} 
          icon={<AlertTriangle size={20} />} 
          accent="text-rose-600 bg-rose-100/80" 
        />
        <StatCard 
          title={t('field_personnel')} 
          value={stats.activeVolunteers} 
          subtitle={`${volunteers.length} registered volunteers`} 
          icon={<Users size={20} />} 
          accent="text-blue-700 bg-blue-100/80" 
        />
        <StatCard 
          title={t('success_rate')} 
          value={stats.resolved} 
          subtitle={`${stats.totalIncidents > 0 ? Math.round((stats.resolved / stats.totalIncidents) * 100) : 0}% request completion`} 
          icon={<CheckCircle2 size={20} />} 
          accent="text-emerald-600 bg-emerald-100/80" 
        />
        <StatCard 
          title={t('active_missions')} 
          value={stats.inProgress} 
          subtitle={`${stats.inProgress} live active tasks`} 
          icon={<ClipboardList size={20} />} 
          accent="text-amber-700 bg-amber-100/80" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-slate-100">Recent Community Needs</h2>
            <span className="text-xs text-slate-400">Latest 6 records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-700">
                  <th className="py-2 font-semibold">ID</th>
                  <th className="py-2 font-semibold">Type</th>
                  <th className="py-2 font-semibold">Urgency</th>
                  <th className="py-2 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Priority</th>
                </tr>
              </thead>
              <tbody>
                {recentIncidents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-5 text-slate-400">No community need data available yet.</td>
                  </tr>
                )}
                {recentIncidents.map((item) => (
                  <tr key={item.id} className="border-b border-slate-800">
                    <td className="py-3 font-semibold text-slate-100">#{item.id}</td>
                    <td className="py-3 capitalize text-slate-300">{item.type}</td>
                    <td className="py-3 text-slate-300">{item.severity}</td>
                    <td className="py-3 capitalize text-slate-300">{String(item.status || '').replace('_', ' ')}</td>
                    <td className="py-3 text-cyan-300 font-semibold">{safePriority(item.priority_score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-100 mb-5">Impact Breakdown</h2>
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-400 mb-2">Urgency</p>
              <div className="space-y-2 text-sm text-slate-200">
                <div className="flex justify-between"><span>Critical</span><span className="font-semibold">{severityCount.critical}</span></div>
                <div className="flex justify-between"><span>High</span><span className="font-semibold">{severityCount.high}</span></div>
                <div className="flex justify-between"><span>Medium</span><span className="font-semibold">{severityCount.medium}</span></div>
                <div className="flex justify-between"><span>Low</span><span className="font-semibold">{severityCount.low}</span></div>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-700">
              <p className="text-xs text-slate-400 mb-2">Category Mix</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(categoryCount).slice(0, 8).map(([key, value]) => (
                  <span key={key} className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-200 text-xs border border-slate-700">
                    {key}: {value}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">Urgent Needs Queue</h2>
          <div className="space-y-3">
            {topPriority.length === 0 && <p className="text-sm text-slate-400">No urgent community needs available.</p>}
            {topPriority.map((item) => (
              <div key={item.id} className="p-4 rounded-lg border border-slate-700 bg-slate-800/60 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-100 capitalize">#{item.id} • {item.type}</p>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-1">{item.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">Priority</p>
                  <p className="text-lg font-semibold text-rose-500">{safePriority(item.priority_score)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-100 mb-4">NGO Use Cases</h2>
          <ul className="space-y-3 text-sm text-slate-200">
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600" /><span>Food distribution requests routed to nearby community volunteers.</span></li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600" /><span>Medicine delivery prioritized by urgency and affected population.</span></li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600" /><span>Field support tasks tracked with audit-ready status transitions and proof.</span></li>
          </ul>
        </Card>
      </div>

    </div>
  );
};

export default DashboardPage;
