import React, { useMemo, useState } from 'react';
import { 
  Search, 
  Plus,
  MapPin, 
  Calendar, 
  User, 
  CheckCircle2, 
  Clock,
  AlertCircle
} from 'lucide-react';

const normalizeStatus = (status) => String(status || '').toLowerCase().replace('_', '-');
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

  const incidentById = useMemo(
    () => new Map(incidents.map((item) => [item.id, item])),
    [incidents]
  );
  const volunteerById = useMemo(
    () => new Map(volunteers.map((item) => [item.id, item])),
    [volunteers]
  );

  const enrichedAssignments = useMemo(() => {
    return tasks
      .map((task) => {
        const incident = incidentById.get(task.incident_id);
        const volunteer = volunteerById.get(task.volunteer_id);
        // Closed tasks show how they ended; open WhatsApp offers show that we're waiting on the volunteer.

        const status = task.completed_at
          ? CLOSED[task.state] || 'completed'
          : task.state === 'offered' ? 'awaiting reply' : normalizeStatus(incident?.status || 'assigned');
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
  const busyVolunteerIds = new Set(
    tasks.filter((item) => !item.completed_at).map((item) => item.volunteer_id)
  );
  const availableVolunteers = volunteers.filter((item) => !busyVolunteerIds.has(item.id));

  const getStatusStyle = (status) => {
    switch(status) {
      case 'assigned': return 'bg-blue-50 text-blue-600 border-blue-100';
      case 'in-progress': return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'completed': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'awaiting reply': return 'bg-sky-50 text-sky-700 border-sky-100';
      case 'declined':
      case 'no reply':
      case 'cancelled': return 'bg-slate-100 text-slate-500 border-slate-200';
      default: return 'bg-slate-50 text-slate-600 border-slate-100';
    }
  };

  return (
    <div className="p-8 mt-10">
      <div className="bg-slate-900/70 rounded-xl border border-slate-700 p-5 mb-6">
        <h3 className="text-lg font-bold text-slate-100">Create Active Task</h3>
        <p className="text-sm text-slate-300 mt-1">Assign a volunteer to an active community need.</p>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={assignIncidentId}
            onChange={(e) => setAssignIncidentId(e.target.value)}
            className="h-11 bg-slate-800 border border-slate-700 rounded-lg px-3 text-sm text-slate-100 outline-none"
          >
            <option value="">Select community need</option>
            {assignableIncidents.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} - {item.type} ({normalizeStatus(item.status)})
              </option>
            ))}
          </select>
          <select
            value={assignVolunteerId}
            onChange={(e) => setAssignVolunteerId(e.target.value)}
            className="h-11 bg-slate-800 border border-slate-700 rounded-lg px-3 text-sm text-slate-100 outline-none"
          >
            <option value="">Select volunteer</option>
            {availableVolunteers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            onClick={onCreateAssignment}
            className="h-11 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition flex items-center justify-center gap-2"
          >
            <Plus size={16} />
            Create Task
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Active Tasks</h2>
          <p className="text-sm text-slate-300 mt-1 font-medium">{enrichedAssignments.length} total tasks</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search active tasks..." 
              className="bg-slate-800 border border-slate-700 rounded-lg py-2 pl-10 pr-4 text-sm text-slate-100 focus:ring-2 focus:ring-blue-500/40 transition-all outline-none"
            />
          </div>
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg py-2 px-4 text-sm text-slate-100 focus:ring-2 focus:ring-blue-500/40 transition-all outline-none appearance-none cursor-pointer pr-10 relative"
          >
            <option value="all">All Status</option>
            <option value="assigned">Assigned</option>
            <option value="in-progress">In Progress</option>
            <option value="awaiting reply">Awaiting reply</option>
            <option value="completed">Completed</option>
            <option value="declined">Declined</option>
            <option value="no reply">No reply</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 && (
          <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-8 text-center text-slate-300">
            <AlertCircle size={20} className="mx-auto mb-2" />
            No active tasks match this filter.
          </div>
        )}
        {filtered.map(assignment => (
          <div key={assignment.id} className="bg-slate-900/70 p-6 rounded-xl border border-slate-700 shadow-sm hover:shadow-md transition-all group flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${getStatusStyle(assignment.status)}`}>
                {assignment.status === 'completed' ? <CheckCircle2 size={24} /> : <Clock size={24} />}
              </div>
              
              <div>
                <h3 className="font-bold text-slate-100 text-lg group-hover:text-blue-300 transition-colors tracking-tight">{assignment.title}</h3>
                <div className="flex items-center gap-4 mt-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <User size={14} className="text-slate-400" />
                    <span>{assignment.volunteer?.name || `Volunteer #${assignment.task.volunteer_id}`}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <MapPin size={14} className="text-slate-400" />
                    <span>
                      {assignment.incident
                        ? `${Number(assignment.incident.latitude).toFixed(3)}, ${Number(assignment.incident.longitude).toFixed(3)}`
                        : 'Unknown'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <Calendar size={14} className="text-slate-400" />
                    <span>{new Date(assignment.date).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <span className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getStatusStyle(assignment.status)}`}>
                {assignment.status}
              </span>
              <div className="flex items-center gap-2">
                {!assignment.task.completed_at && (
                  <>
                    <button
                      onClick={() => onStatusChange(assignment.incident?.id, 'in-progress')}
                      disabled={!assignment.incident?.id}
                      className="px-3 h-9 rounded-lg border border-amber-200 text-amber-700 bg-amber-50 text-xs font-semibold hover:bg-amber-100"
                    >
                      Start Task
                    </button>
                    <button
                      onClick={() => onStatusChange(assignment.incident?.id, 'resolved')}
                      disabled={!assignment.incident?.id}
                      className="px-3 h-9 rounded-lg border border-emerald-200 text-emerald-700 bg-emerald-50 text-xs font-semibold hover:bg-emerald-100"
                    >
                      Mark Resolved
                    </button>
                    <button
                      onClick={() => onSubmitProof?.(assignment.task.id)}
                      className="px-3 h-9 rounded-lg border border-cyan-200 text-cyan-700 bg-cyan-50 text-xs font-semibold hover:bg-cyan-100"
                    >
                      Submit Proof
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AssignmentsPage;
