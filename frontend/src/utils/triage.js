export function normalizeStatus(status) {
  return String(status || '').toLowerCase().replace('_', '-');
}

export function formatPriority(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return 1;
  return Math.min(100, Math.max(1, Math.round(n)));
}

export function getSeverityMeta(severity) {
  const s = Number(severity || 0);
  if (s >= 8) return { level: 'critical', label: 'Critical', textClass: 'text-red-700 bg-red-50 border-red-200' };
  if (s >= 5) return { level: 'high', label: 'High', textClass: 'text-amber-700 bg-amber-50 border-amber-200' };
  if (s >= 3) return { level: 'medium', label: 'Medium', textClass: 'text-sky-700 bg-sky-50 border-sky-200' };
  return { level: 'low', label: 'Low', textClass: 'text-zinc-700 bg-zinc-100 border-zinc-200' };
}

export function filterIncidents(incidents, { search = '', status = 'all', severity = 'all' } = {}) {
  const query = search.trim().toLowerCase();
  const normalizedTargetStatus = status.replace('_', '-');
  return incidents.filter((item) => {
    const sevMeta = getSeverityMeta(item.severity);
    const itemStatus = normalizeStatus(item.status);
    const matchesSearch =
      !query ||
      String(item.id || '').includes(query) ||
      String(item.type || '').toLowerCase().includes(query) ||
      String(item.description || '').toLowerCase().includes(query);
    const matchesStatus = status === 'all' || itemStatus === normalizedTargetStatus;
    const matchesSeverity = severity === 'all' || sevMeta.level === severity;
    return matchesSearch && matchesStatus && matchesSeverity;
  });
}

export function computeDashboardStats(incidents = [], volunteers = []) {
  const totalIncidents = incidents.length;
  const activeVolunteers = volunteers.length;
  const resolved = incidents.filter((item) => normalizeStatus(item.status) === 'resolved').length;
  const inProgress = incidents.filter((item) => {
    const s = normalizeStatus(item.status);
    return s === 'in-progress' || s === 'assigned';
  }).length;
  return { totalIncidents, activeVolunteers, resolved, inProgress };
}

export function computeImpactMetrics(incidents = [], serverStats = null) {
  const resolvedItems = incidents.filter((item) => normalizeStatus(item.status) === 'resolved');
  const urgentItems = incidents.filter(
    (item) => !['resolved', 'cancelled'].includes(normalizeStatus(item.status)) && Number(item.severity || 0) >= 8
  );
  const areasCovered = new Set(
    incidents
      .filter((item) => !item.location_approx)
      .map((item) => `${Number(item.latitude || 0).toFixed(2)},${Number(item.longitude || 0).toFixed(2)}`)
  ).size;
  const resolutionRate = incidents.length ? Math.round((resolvedItems.length / incidents.length) * 100) : 0;
  return {
    peopleReached: serverStats?.people_reached_reported ?? 0,
    requestsResolved: resolvedItems.length,
    areasCovered,
    pendingUrgentRequests: urgentItems.length,
    resolutionRate,
    medianResolutionHours: serverStats?.median_resolution_hours ?? null,
    completedTasks: serverStats?.completed_tasks ?? 0,
    byChannel: serverStats?.by_channel || {},
  };
}

export function resolveApiBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\/(127\.0\.0\.1|localhost):8000\/?$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

const VOLUNTEER_POOL = [
  { name: 'Ananya Iyer', skills: ['food', 'distribution'], distanceKm: 0.1, reliability: 0.95 },
  { name: 'Aarav Sharma', skills: ['medical', 'triage'], distanceKm: 0.4, reliability: 0.92 },
  { name: 'Priya Nair', skills: ['water', 'logistics'], distanceKm: 0.7, reliability: 0.89 },
  { name: 'Rohan Patel', skills: ['shelter', 'construction'], distanceKm: 0.5, reliability: 0.91 },
  { name: 'Kabir Mehta', skills: ['water', 'rescue'], distanceKm: 1.6, reliability: 0.88 },
];

export function simulateTriage(rawText, { requireGps = true, hasGps = true, autoOffer = true } = {}) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  let type = 'logistics';
  if (/water|paani|pani|drinking|pipeline|पाणी|पानी|जल/.test(lower)) type = 'water';
  else if (/food|khana|meal|ration|hunger|खाना|भोजन|अन्न/.test(lower)) type = 'food';
  else if (/medic|injur|doctor|clinic|first aid|hospital|दवा|इलाज|औषध/.test(lower)) type = 'medical';
  else if (/shelter|blanket|tent|roof|homeless|छप्पर|तंबू|आसरा/.test(lower)) type = 'shelter';
  else if (/flood|rescue|trapped|collapse|storm|बचाव/.test(lower)) type = 'rescue';

  let severity = 5;
  if (/urgent|critical|emergency|immediately|turant|collapse|trapped|तुरंत/.test(lower)) severity = 9;
  else if (/high|severe|broken|needed|chahiye|हवे/.test(lower)) severity = 7;
  else if (/low|minor|check/.test(lower)) severity = 3;

  let peopleAffected = 1;
  let peopleKnown = false;
  const familyMatch = text.match(/(\d+)\s*(?:families|family|parivar|परिवार|कुटुंब)/i);
  const peopleMatch = text.match(/(\d+)\s*(?:people|persons|log|residents|children|kids|लोग)/i);
  if (familyMatch) {
    peopleAffected = Math.max(1, Number.parseInt(familyMatch[1], 10) * 4);
    peopleKnown = true;
  } else if (peopleMatch) {
    peopleAffected = Math.max(1, Number.parseInt(peopleMatch[1], 10));
    peopleKnown = true;
  }

  const priorityScore = Math.min(
    100,
    Math.round((severity * 7.2 + Math.log10(peopleAffected + 1) * 9.5) * 100) / 100
  );

  const ranked = [...VOLUNTEER_POOL]
    .map((v) => {
      const skillMatch = v.skills.includes(type) ? 1 : 0.25;
      const distScore = Math.max(0, 1 - v.distanceKm / 50);
      const matchScore = Math.round((skillMatch * 0.5 + distScore * 0.35 + v.reliability * 0.15) * 100);
      return { ...v, matchScore };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const topVolunteer = ranked[0];
  let dispatchState = 'Queued for coordinator review';
  if (requireGps && !hasGps) {
    dispatchState = 'Awaiting reporter location pin before dispatch';
  } else if (autoOffer && topVolunteer) {
    dispatchState = `Auto-offered to ${topVolunteer.name} (${topVolunteer.skills.join(', ')} · ${topVolunteer.distanceKm} km)`;
  }

  return {
    type,
    severity,
    people_affected: peopleAffected,
    people_known: peopleKnown,
    priority_score: priorityScore,
    matched_volunteer: topVolunteer,
    dispatch_state: dispatchState,
  };
}


