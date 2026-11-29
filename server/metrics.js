import { store, TaskState } from './store.js';

export const COLUMNS = [
  'incident_id',
  'created_at',
  'channel',
  'type',
  'severity',
  'status',
  'location_approx',
  'first_offer_min',
  'accepted_min',
  'resolved_min',
  'volunteers_asked',
  'handovers',
];

function minutesBetween(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round(((end - start) / 60000) * 10) / 10;
}

export function median(values) {
  const nums = values.filter((v) => v !== null && v !== undefined && Number.isFinite(v)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  const m = nums.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  return Math.round(m * 10) / 10;
}

export function requestRows() {
  const tasksByIncident = new Map();
  const sortedTasks = [...store.tasks].sort(
    (a, b) => new Date(a.assigned_at).getTime() - new Date(b.assigned_at).getTime()
  );
  for (const t of sortedTasks) {
    const list = tasksByIncident.get(t.incident_id) || [];
    list.push(t);
    tasksByIncident.set(t.incident_id, list);
  }

  const sortedIncidents = [...store.incidents].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return sortedIncidents.map((inc) => {
    const tasks = tasksByIncident.get(inc.id) || [];
    const firstOffer = tasks[0]?.assigned_at || null;
    const accepted = tasks.find((t) => t.accepted_at)?.accepted_at || null;
    const done = tasks.find((t) => t.state === TaskState.DONE)?.completed_at || null;
    const volunteersAsked = new Set(tasks.map((t) => t.volunteer_id)).size;
    const handovers = tasks.filter((t) => t.state === TaskState.DECLINED || t.state === TaskState.EXPIRED).length;

    return {
      incident_id: inc.id,
      created_at: inc.created_at ? inc.created_at.slice(0, 19) : '',
      channel: inc.channel || 'web',
      type: inc.type,
      severity: inc.severity,
      status: inc.status || '',
      location_approx: Boolean(inc.location_approx),
      first_offer_min: minutesBetween(inc.created_at, firstOffer),
      accepted_min: minutesBetween(inc.created_at, accepted),
      resolved_min: minutesBetween(inc.created_at, done),
      volunteers_asked: volunteersAsked,
      handovers,
    };
  });
}

export function metricsSummary(rows) {
  const n = rows.length;
  const resolved = rows.filter((r) => r.resolved_min !== null);
  const byChannel = {};
  for (const r of rows) {
    byChannel[r.channel] = (byChannel[r.channel] || 0) + 1;
  }
  return {
    requests: n,
    resolved: resolved.length,
    resolution_rate_pct: n ? Math.round((100 * resolved.length) / n * 10) / 10 : null,
    median_minutes_to_first_offer: median(rows.map((r) => r.first_offer_min)),
    median_minutes_to_accept: median(rows.map((r) => r.accepted_min)),
    median_minutes_to_resolve: median(rows.map((r) => r.resolved_min)),
    requests_needing_handover: rows.filter((r) => r.handovers > 0).length,
    requests_missing_location: rows.filter((r) => r.location_approx).length,
    by_channel: byChannel,
  };
}

export function rowsToCsv(rows) {
  const escape = (val) => {
    if (val === null || val === undefined) return '';
    const s = String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const header = COLUMNS.join(',');
  const lines = rows.map((row) => COLUMNS.map((col) => escape(row[col])).join(','));
  return [header, ...lines].join('\r\n') + '\r\n';
}
