import React from 'react';
import { Search, AlertTriangle, Clock, CheckCircle2, ChevronRight } from 'lucide-react';

function Card({ children, className = '' }) {
  return <div className={`bg-slate-900/70 border border-slate-700 rounded-xl p-6 shadow-sm ${className}`}>{children}</div>;
}

const IncidentsPage = ({
  incidents,
  incidentSearch,
  incidentStatusFilter,
  incidentSeverityFilter,
  setIncidentSearch,
  setIncidentStatusFilter,
  setIncidentSeverityFilter,
  onStatusChange,
  onCreateNew,
  canOperate = true,
}) => {
  const normalizeStatus = (status) => String(status || '').toLowerCase().replace('_', '-');
  const safePriority = (value) => {
    const n = Number(value || 0);
    if (!Number.isFinite(n)) return 1;
    return Math.min(100, Math.max(1, Math.round(n)));
  };
  return (
    <div className="p-8 mt-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold text-slate-100 tracking-tight">Community Needs</h1>
          <p className="text-slate-300 font-medium mt-1">{incidents.length} support requests in view</p>
        </div>
        <button
          onClick={onCreateNew}
          disabled={!canOperate}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold h-11 px-6 rounded-lg text-sm transition-all shadow-lg shadow-blue-900/40 disabled:opacity-50"
        >
          Add Community Need
        </button>
      </div>

      <Card>
        <div className="flex flex-wrap gap-4 mb-8">
          <div className="flex-1 min-w-[300px] relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              value={incidentSearch} 
              onChange={(e) => setIncidentSearch(e.target.value)} 
              placeholder="Search by request ID, type, or description..." 
            className="w-full h-12 bg-slate-800 border border-slate-700 rounded-xl pl-11 pr-4 text-sm text-slate-100 focus:ring-2 focus:ring-blue-500/40 outline-none transition-all" 
            />
          </div>
          <div className="flex gap-2">
            <select 
              value={incidentStatusFilter} 
              onChange={(e) => setIncidentStatusFilter(e.target.value)} 
              className="h-12 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-200 outline-none cursor-pointer hover:bg-slate-700 transition-all"
            >
              <option value="all">All Status</option>
              <option value="reported">Reported</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
            <select 
              value={incidentSeverityFilter} 
              onChange={(e) => setIncidentSeverityFilter(e.target.value)} 
              className="h-12 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-200 outline-none cursor-pointer hover:bg-slate-700 transition-all"
            >
              <option value="all">All Urgency</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {incidents.length === 0 && (
            <div className="py-20 text-center">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
                <Search size={24} className="text-slate-300" />
              </div>
              <p className="text-slate-400 font-bold uppercase tracking-widest text-[11px]">No matching community needs found</p>
            </div>
          )}
          {incidents.map((item) => (
            <div key={item.id} className="group border border-slate-700 rounded-2xl p-5 flex items-center justify-between hover:border-blue-500/60 hover:bg-slate-800/70 transition-all">
              <div className="flex items-center gap-6">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                  item.severity >= 8 ? 'bg-rose-50 text-rose-600' :
                  item.severity >= 5 ? 'bg-orange-50 text-orange-600' :
                  'bg-blue-50 text-blue-600'
                }`}>
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-bold text-slate-100 text-lg uppercase tracking-tight">{item.type}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase tracking-widest">#{item.id}</span>
                  </div>
                  <p className="text-sm text-slate-300 font-medium line-clamp-1">{item.description}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-8 text-right">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Urgency Score</p>
                  <p className="text-lg font-bold text-cyan-300 leading-none">{safePriority(item.priority_score)}</p>
                </div>
                
                <div className="w-32">
                   <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                     normalizeStatus(item.status) === 'resolved' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                     normalizeStatus(item.status) === 'in-progress' ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                     'bg-blue-50 text-blue-600 border border-blue-100'
                   }`}>
                     {normalizeStatus(item.status)}
                   </span>
                </div>

                {canOperate && <div className="flex gap-2">
                  <button 
                    onClick={() => onStatusChange(item.id, 'in-progress')}
                    className="p-2.5 rounded-xl bg-white border border-slate-100 text-slate-400 hover:text-amber-600 hover:border-amber-200 hover:bg-amber-50 transition-all shadow-sm"
                    title="Mark In Progress"
                  >
                    <Clock size={18} />
                  </button>
                  <button 
                    onClick={() => onStatusChange(item.id, 'resolved')}
                    className="p-2.5 rounded-xl bg-white border border-slate-100 text-slate-400 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 transition-all shadow-sm"
                    title="Mark Resolved"
                  >
                    <CheckCircle2 size={18} />
                  </button>
                  <button className="p-2.5 rounded-xl bg-white border border-slate-100 text-slate-400 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all shadow-sm">
                    <ChevronRight size={18} />
                  </button>
                </div>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default IncidentsPage;
