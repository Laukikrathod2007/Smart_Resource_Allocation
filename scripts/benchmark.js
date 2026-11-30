// Reproducible benchmark for SmartResource. Run: node scripts/benchmark.js
// Uses only local code and the hand-labelled eval sets; no network, no API keys.
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { heuristicExtract } from '../server/ai.js';
import { extractIncidentWithSdk } from '../server/gemini.js';
import { calculatePriority, distanceKm, findBestVolunteers } from '../server/logic.js';

const URGENT_SEVERITY = 8; // severity >= 8 counts as "urgent"

function loadJsonl(path) {
  return fs.readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

function pct(n) {
  return `${(n * 100).toFixed(1)}%`;
}

function quantile(sorted, q) {
  const i = Math.min(sorted.length - 1, Math.floor(q * sorted.length));
  return sorted[i];
}

async function scoreSet(name, rows, extract = heuristicExtract) {
  let typeOk = 0;
  let peopleOk = 0;
  let tp = 0;
  let fp = 0;
  let fn = 0;
  const counts = {};
  for (const r of rows) {
    const out = (await extract(r.text)) || heuristicExtract(r.text);
    counts[r.type] = (counts[r.type] || 0) + 1;
    if (out.type === r.type) typeOk += 1;
    const predUrgent = out.severity >= URGENT_SEVERITY;
    if (predUrgent && r.urgent) tp += 1;
    else if (predUrgent && !r.urgent) fp += 1;
    else if (!predUrgent && r.urgent) fn += 1;
    const truthPeople = r.people ?? null;
    const predPeople = out.people_known ? out.people_affected : null;
    if (truthPeople === predPeople) peopleOk += 1;
  }
  const majority = Math.max(...Object.values(counts));
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    name,
    n: rows.length,
    languages: [...new Set(rows.map((r) => r.lang))].join('/'),
    typeAccuracy: typeOk / rows.length,
    majorityBaseline: majority / rows.length,
    urgentPrecision: precision,
    urgentRecall: recall,
    urgentF1: f1,
    peopleAccuracy: peopleOk / rows.length,
  };
}

function benchLatency(rows, iterations = 20000) {
  const times = [];
  for (let i = 0; i < iterations; i += 1) {
    const r = rows[i % rows.length];
    const t0 = performance.now();
    const out = heuristicExtract(r.text);
    calculatePriority(out.severity, out.people_affected, out.people_known);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { iterations, p50: quantile(times, 0.5), p95: quantile(times, 0.95), p99: quantile(times, 0.99) };
}

// Deterministic pseudo-random numbers so results are identical on every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function benchMatching({ volunteersCount = 500, incidents = 1000 } = {}) {
  const rand = rng(42);
  const skills = ['medical', 'food', 'water', 'shelter', 'rescue', 'logistics', 'triage', 'transport'];
  const types = ['medical', 'food', 'water', 'shelter', 'rescue'];
  const centre = { lat: 19.076, lon: 72.8777 };
  const jitter = () => (rand() - 0.5) * 0.6; // about +/- 33 km
  const volunteers = Array.from({ length: volunteersCount }, (_, i) => ({
    id: i + 1,
    skills: `${skills[Math.floor(rand() * skills.length)]}, ${skills[Math.floor(rand() * skills.length)]}`,
    latitude: centre.lat + jitter(),
    longitude: centre.lon + jitter(),
    reliability_score: 0.6 + rand() * 0.4,
    is_available: rand() > 0.2,
  }));

  let skillMatched = 0;
  let assigned = 0;
  let bestDistSum = 0;
  let randomDistSum = 0;
  let randomCount = 0;
  const times = [];
  for (let k = 0; k < incidents; k += 1) {
    const incident = { type: types[k % types.length], latitude: centre.lat + jitter(), longitude: centre.lon + jitter() };
    const t0 = performance.now();
    const [best] = findBestVolunteers(incident, volunteers, 1);
    times.push(performance.now() - t0);
    if (!best) continue;
    assigned += 1;
    bestDistSum += best.distance_km;
    if (best.volunteer.skills.includes(incident.type)) skillMatched += 1;
    const pool = volunteers.filter((v) => v.is_available);
    const pick = pool[Math.floor(rand() * pool.length)];
    randomDistSum += distanceKm(incident, pick);
    randomCount += 1;
  }
  times.sort((a, b) => a - b);
  return {
    volunteersCount,
    incidents,
    assignedRate: assigned / incidents,
    exactSkillRate: skillMatched / Math.max(1, assigned),
    avgBestKm: bestDistSum / Math.max(1, assigned),
    avgRandomKm: randomDistSum / Math.max(1, randomCount),
    p50: quantile(times, 0.5),
    p95: quantile(times, 0.95),
  };
}

const dev = loadJsonl('backend/eval/messages.jsonl');
const holdout = loadJsonl('backend/eval/holdout.jsonl');
const sets = [await scoreSet('dev (tuned on)', dev), await scoreSet('holdout (unseen)', holdout)];
if (process.argv.includes('--with-ai')) {
  if (!process.env.GEMINI_API_KEY) {
    console.error('Set GEMINI_API_KEY to run --with-ai.');
    process.exit(1);
  }
  // Gemini is scored on the unseen holdout only. Requests are sent one at a time to stay within free-tier limits.
  const geminiExtract = async (text) => {
    const r = await extractIncidentWithSdk(text);
    if (!r) return null;
    const people = Number.isInteger(r.people_affected) && r.people_affected > 0 ? r.people_affected : null;
    return { type: r.type, severity: r.severity, people_affected: people ?? 1, people_known: people !== null };
  };
  sets.push(await scoreSet('holdout, Gemini', holdout, geminiExtract));
}
const lat = benchLatency([...dev, ...holdout]);
const match = benchMatching();

console.log('\n=== Triage accuracy (keyword heuristic, no AI) ===');
console.table(
  sets.map((s) => ({
    set: s.name,
    messages: s.n,
    languages: s.languages,
    'category acc': pct(s.typeAccuracy),
    'baseline acc': pct(s.majorityBaseline),
    'urgent precision': pct(s.urgentPrecision),
    'urgent recall': pct(s.urgentRecall),
    'urgent F1': pct(s.urgentF1),
    'people-count acc': pct(s.peopleAccuracy),
  })),
);

console.log('=== Triage + priority latency (local, single core) ===');
console.log(`${lat.iterations} runs: p50 ${lat.p50.toFixed(3)} ms, p95 ${lat.p95.toFixed(3)} ms, p99 ${lat.p99.toFixed(3)} ms`);

console.log('\n=== Volunteer matching (synthetic, seed 42) ===');
console.log(`${match.incidents} incidents vs ${match.volunteersCount} volunteers (80% available)`);
console.log(`assigned: ${pct(match.assignedRate)}, exact skill match: ${pct(match.exactSkillRate)}`);
console.log(`avg distance best match: ${match.avgBestKm.toFixed(2)} km vs random available volunteer: ${match.avgRandomKm.toFixed(2)} km (${pct(1 - match.avgBestKm / match.avgRandomKm)} shorter)`);
console.log(`match latency: p50 ${match.p50.toFixed(3)} ms, p95 ${match.p95.toFixed(3)} ms`);
