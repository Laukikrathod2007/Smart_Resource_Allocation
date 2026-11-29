import React from 'react';
import { CheckCircle2, Clock, Plus, Search } from 'lucide-react';
import { formatPriority, getSeverityMeta, normalizeStatus } from '../utils/triage';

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
  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">Community Needs</h1>
          <p className="text-sm text-zinc-600 mt-1 tabular-nums">{incidents.length} support requests in view</p>
        </div>
        {canOperate && (
          <button type="button" onClick={onCreateNew} className="btn-accent h-10 px-4 text-xs shrink-0">
            <Plus size={15} />
            Add community need
          </button>
        )}
      </div>

      <div className="saas-panel overflow-hidden">
        {/* Filter toolbar */}
        <div className="p-4 border-b border-zinc-200 flex flex-wrap items-center gap-3 bg-zinc-50/60">
          <div className="flex-1 min-w-[240px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
            <input
              aria-label="Search community needs"
              value={incidentSearch}
              onChange={(e) => setIncidentSearch(e.target.value)}
              placeholder="Search by request ID, category, or description..."
              className="w-full h-10 bg-white border border-zinc-200 rounded-lg pl-9 pr-3 text-sm text-zinc-900 focus:border-zinc-900 outline-none transition-colors"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by status"
              value={incidentStatusFilter}
              onChange={(e) => setIncidentStatusFilter(e.target.value)}
              className="h-10 bg-white border border-zinc-200 rounded-lg px-3 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900 cursor-pointer"
            >
              <option value="all">All statuses</option>
              <option value="reported">Reported</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In progress</option>
              <option value="resolved">Resolved</option>
            </select>
            <select
              aria-label="Filter by urgency"
              value={incidentSeverityFilter}
              onChange={(e) => setIncidentSeverityFilter(e.target.value)}
              className="h-10 bg-white border border-zinc-200 rounded-lg px-3 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900 cursor-pointer"
            >
              <option value="all">All urgency levels</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {/* Rows */}
        {incidents.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-zinc-900">No matching community needs found</p>
            <p className="text-xs text-zinc-500 mt-1">Adjust your search filters or log a new community request.</p>
            {canOperate && (
              <button type="button" onClick={onCreateNew} className="btn-outline h-9 px-4 text-xs mt-4">
                Report community need
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-200">
            {incidents.map((item) => {
              const sevMeta = getSeverityMeta(item.severity);
              const status = normalizeStatus(item.status);
              return (
                <div
                  key={item.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mb-1">
                      <span className="font-mono font-semibold text-zinc-900 tabular-nums">#{item.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-medium text-zinc-800">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium px-1.5 py-0.5 rounded border text-[11px] ${sevMeta.textClass}`}>
                        {sevMeta.label} ({item.severity}/10)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.people_known ? `${item.people_affected} people` : 'Count not stated'}</span>
                      {item.location_approx && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700">Approximate location</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-zinc-800 font-medium line-clamp-2">{item.description}</p>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">Priority</p>
                      <p className="text-base font-bold font-mono text-zinc-900 tabular-nums">
                        {formatPriority(item.priority_score)}
                      </p>
                    </div>

                    <div className="w-28 text-right">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-xs font-medium border capitalize ${
                          status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : status === 'in-progress'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : status === 'assigned'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {status}
                      </span>
                    </div>

                    {canOperate && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStatusChange(item.id, 'in-progress')}
                          className="btn-outline h-8 px-2.5 text-xs"
                          title={`Mark request #${item.id} in progress`}
                        >
                          <Clock size={13} />
                          In progress
                        </button>
                        <button
                          type="button"
                          onClick={() => onStatusChange(item.id, 'resolved')}
                          className="btn-outline h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200"
                          title={`Mark request #${item.id} resolved`}
                        >
                          <CheckCircle2 size={13} />
                          Resolve
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default IncidentsPage;
