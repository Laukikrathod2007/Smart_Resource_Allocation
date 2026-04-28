import React from 'react';
import { 
  MousePointer2, 
  MousePointerClick, 
  CheckCircle2, 
  Star, 
  Users, 
  Clock, 
  AlertTriangle, 
  UserCheck 
} from 'lucide-react';

const AnalyticsPage = ({ impactMetrics }) => {
  const stats = [
    { label: 'Families Helped', value: String(impactMetrics?.familiesHelped ?? 0), sub: 'Estimated reach', icon: <MousePointer2 />, color: 'bg-indigo-600' },
    { label: 'Requests Resolved', value: String(impactMetrics?.requestsResolved ?? 0), sub: 'Closed successfully', icon: <MousePointerClick />, color: 'bg-emerald-500' },
    { label: 'Resolution Rate', value: `${impactMetrics?.resolutionRate ?? 0}%`, sub: 'Need closure rate', icon: <CheckCircle2 />, color: 'bg-blue-500' },
    { label: 'Community Impact Score', value: String(impactMetrics?.communityImpactScore ?? 0), sub: 'Overall', icon: <Star />, color: 'bg-violet-500' },
    { label: 'Areas Covered', value: String(impactMetrics?.areasCovered ?? 0), icon: <Users />, color: 'bg-cyan-500' },
    { label: 'Avg. Response Time', value: '2.4 hrs', icon: <Clock />, color: 'bg-orange-500' },
    { label: 'Pending Urgent Requests', value: String(impactMetrics?.pendingUrgentRequests ?? 0), icon: <AlertTriangle />, color: 'bg-rose-500' },
    { label: 'Volunteer Efficiency', value: `${impactMetrics?.volunteerEfficiency ?? 0}%`, icon: <UserCheck />, color: 'bg-teal-500' },
  ];

  return (
    <div className="p-8 mt-10">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-100">Impact Analytics</h2>
        <p className="text-sm text-slate-300 mt-1 font-medium">Operational KPIs for NGO coordination, volunteer efficiency, and community outcomes.</p>
      </div>

      {/* Grid of Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {stats.map((stat, idx) => (
          <div key={idx} className="stat-card flex items-center gap-4">
            <div className={`w-12 h-12 ${stat.color} rounded-xl flex items-center justify-center text-white`}>
              {React.cloneElement(stat.icon, { size: 20 })}
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{stat.label}</p>
              <h3 className="text-2xl font-bold text-slate-100 leading-tight">{stat.value}</h3>
              {stat.sub && <p className="text-[10px] text-slate-400 font-medium">{stat.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Line Chart Mock */}
        <div className="lg:col-span-2 bg-slate-900/70 p-6 rounded-xl border border-slate-700 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
             <div className="w-1.5 h-4 bg-blue-600 rounded-full" />
             <h3 className="text-sm font-bold text-slate-100 uppercase tracking-tight">Response Trend</h3>
          </div>
          <div className="h-64 flex items-end justify-between px-4 relative">
             {/* Lines and dots mock */}
             <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 400 100" preserveAspectRatio="none">
               <path d="M 0 80 Q 50 85 100 82 Q 150 78 200 85 Q 250 88 300 80 Q 350 75 400 10" 
                 fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
               <circle cx="0" cy="80" r="3" fill="#111827" stroke="#60a5fa" strokeWidth="2" />
               <circle cx="100" cy="82" r="3" fill="#111827" stroke="#60a5fa" strokeWidth="2" />
               <circle cx="200" cy="85" r="3" fill="#111827" stroke="#60a5fa" strokeWidth="2" />
               <circle cx="300" cy="80" r="3" fill="#111827" stroke="#60a5fa" strokeWidth="2" />
               <circle cx="400" cy="10" r="4" fill="#60a5fa" stroke="#111827" strokeWidth="2" />
             </svg>
             
             {[36, 27, 18, 9, 0].map(v => (
               <div key={v} className="absolute left-0 text-[10px] text-slate-500 font-medium" style={{ bottom: `${(v/36)*100}%`, transform: 'translateY(50%)' }}>{v}</div>
             ))}
          </div>
        </div>

        {/* Donut Chart Mock */}
        <div className="bg-slate-900/70 p-6 rounded-xl border border-slate-700 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
             <div className="w-1.5 h-4 bg-blue-600 rounded-full" />
             <h3 className="text-sm font-bold text-slate-100 uppercase tracking-tight">Request Sources</h3>
          </div>
          <div className="flex flex-col items-center">
             <div className="relative w-40 h-40 mb-8">
                {/* Simple SVG Donut Mock */}
                <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#f1f5f9" strokeWidth="4" />
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#22c55e" strokeWidth="4" strokeDasharray="40 100" />
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#3b82f6" strokeWidth="4" strokeDasharray="25 100" strokeDashoffset="-40" />
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#f59e0b" strokeWidth="4" strokeDasharray="20 100" strokeDashoffset="-65" />
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#06b6d4" strokeWidth="4" strokeDasharray="10 100" strokeDashoffset="-85" />
                  <circle cx="18" cy="18" r="16" fill="transparent" stroke="#8b5cf6" strokeWidth="4" strokeDasharray="5 100" strokeDashoffset="-95" />
                </svg>
             </div>
             <div className="w-full space-y-2">
                {[
                  { label: 'WhatsApp', value: 16, color: 'bg-emerald-500' },
                  { label: 'Field Worker', value: 11, color: 'bg-blue-500' },
                  { label: 'Manual Form', value: 7, color: 'bg-orange-500' },
                  { label: 'Survey', value: 3, color: 'bg-cyan-500' },
                  { label: 'Call Intake', value: 1, color: 'bg-violet-500' },
                ].map(source => (
                  <div key={source.label} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${source.color}`} />
                      <span className="text-slate-300 font-medium">{source.label}</span>
                    </div>
                    <span className="font-bold text-slate-100">{source.value}</span>
                  </div>
                ))}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
