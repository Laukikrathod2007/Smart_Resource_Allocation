import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Plus, Search, User } from 'lucide-react';
import { normalizeStatus } from '../utils/triage';

const CLOSED = { done: 'completed', declined: 'declined', expired: 'no reply', cancelled: 'cancelled' };

const AssignmentsPage = ({
  incidents = [],
  volunteers = [],
  tasks = [],
  assignIncidentId,
  setAssignIncidentId,
  assignVolunteerId,
  setAssignVolunteerId,
  onCreateAssignment,
  onStatusChange,
  onSubmitProof,
}) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const incidentById = useMemo(() => new Map(incidents.map((item) => [item.id, item])), [incidents]);
  const volunteerById = useMemo(() => new Map(volunteers.map((item) => [item.id, item])), [volunteers]);

  const enrichedAssignments = useMemo(() => {
    return tasks
      .map((task) => {
        const incident = incidentById.get(task.incident_id);
        const volunteer = volunteerById.get(task.volunteer_id);
        const status = task.completed_at
          ? CLOSED[task.state] || 'completed'
          : task.state === 'offered'
          ? 'awaiting reply'
          : normalizeStatus(incident?.status || 'assigned');
        return {
          id: task.id,
          task,
          incident,
          volunteer,
          status,
          title: incident?.description || `Community Need #${task.incident_id}`,
          date: task.assigned_at,
        };
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [tasks, incidentById, volunteerById]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return enrichedAssignments.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesSearch =
        !query ||
        String(item.title || '').toLowerCase().includes(query) ||
        String(item.volunteer?.name || '').toLowerCase().includes(query) ||
        String(item.incident?.type || '').toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [enrichedAssignments, searchQuery, statusFilter]);

  const assignableIncidents = incidents.filter((item) => normalizeStatus(item.status) !== 'resolved');
  const busyVolunteerIds = new Set(tasks.filter((item) => !item.completed_at).map((item) => item.volunteer_id));
  const availableVolunteers = volunteers.filter((item) => !busyVolunteerIds.has(item.id));

  const getStatusStyle = (status) => {
    switch (status) {
      case 'assigned':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'in-progress':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'awaiting reply':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      default:
        return 'bg-zinc-100 text-zinc-600 border-zinc-200';
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1320px]">
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">Active Tasks</h1>
        <p className="text-sm text-zinc-600 mt-1 tabular-nums">{enrichedAssignments.length} total volunteer assignments</p>
      </div>

      {/* Create Task Card */}
      <div className="saas-panel p-5 mb-6">
        <h2 className="text-sm font-semibold text-zinc-900">Assign volunteer manually</h2>
        <p className="text-xs text-zinc-500 mt-0.5">Pair an open community need with an available volunteer.</p>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            aria-label="Select community need"
            value={assignIncidentId}
            onChange={(e) => setAssignIncidentId(e.target.value)}
            className="h-10 bg-white border border-zinc-200 rounded-lg px-3 text-xs font-medium text-zinc-900 outline-none focus:border-zinc-900"
          >
            <option value="">Select community need</option>
            {assignableIncidents.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} - {item.type} ({normalizeStatus(item.status)})
              </option>
            ))}
          </select>
          <select
            aria-label="Select volunteer"
            value={assignVolunteerId}
            onChange={(e) => setAssignVolunteerId(e.target.value)}
            className="h-10 bg-white border border-zinc-200 rounded-lg px-3 text-xs font-medium text-zinc-900 outline-none focus:border-zinc-900"
          >
            <option value="">Select volunteer</option>
            {availableVolunteers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={onCreateAssignment} className="btn-accent h-10 px-4 text-xs">
            <Plus size={15} />
            Create task
          </button>
        </div>
      </div>

      {/* Task list */}
      <div className="saas-panel overflow-hidden">
        <div className="p-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60">
          <div className="flex-1 min-w-[240px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
            <input
              aria-label="Search active tasks"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks, volunteers, or categories..."
              className="w-full h-10 bg-white border border-zinc-200 rounded-lg pl-9 pr-3 text-sm text-zinc-900 focus:border-zinc-900 outline-none"
            />
          </div>
          <select
            aria-label="Filter tasks by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 bg-white border border-zinc-200 rounded-lg px-3 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900 cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="assigned">Assigned</option>
            <option value="in-progress">In progress</option>
            <option value="awaiting reply">Awaiting reply</option>
            <option value="completed">Completed</option>
            <option value="declined">Declined</option>
            <option value="no reply">No reply</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center text-sm text-zinc-500">
            No tasks match this filter.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200">
            {filtered.map((assignment) => (
              <div
                key={assignment.id}
                className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${getStatusStyle(assignment.status)}`}>
                    {assignment.status === 'completed' ? <CheckCircle2 size={17} /> : <Clock size={17} />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-zinc-900 text-sm truncate">{assignment.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <User size={12} />
                        {assignment.volunteer?.name || `Volunteer #${assignment.task.volunteer_id}`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <MapPin size={12} />
                        {assignment.incident
                          ? `${Number(assignment.incident.latitude).toFixed(3)}, ${Number(assignment.incident.longitude).toFixed(3)}`
                          : 'Unknown'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar size={12} />
                        {new Date(assignment.date).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <span className={`px-2.5 py-1 rounded-md text-xs font-medium border capitalize ${getStatusStyle(assignment.status)}`}>
                    {assignment.status}
                  </span>
                  {!assignment.task.completed_at && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onStatusChange(assignment.incident?.id, 'in-progress')}
                        disabled={!assignment.incident?.id}
                        className="btn-outline h-8 px-2.5 text-xs"
                      >
                        Start task
                      </button>
                      <button
                        type="button"
                        onClick={() => onStatusChange(assignment.incident?.id, 'resolved')}
                        disabled={!assignment.incident?.id}
                        className="btn-outline h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200"
                      >
                        Mark resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => onSubmitProof?.(assignment.task.id)}
                        className="btn-dark h-8 px-2.5 text-xs"
                      >
                        Submit proof
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AssignmentsPage;
