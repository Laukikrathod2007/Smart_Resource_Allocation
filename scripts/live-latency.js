// Measures response time of a deployed instance. Run: node scripts/live-latency.js [url] [count]
// Sends requests one at a time to /health, so it stays well under the app's rate limits.
const base = (process.argv[2] || 'https://smartresource.onrender.com').replace(/\/+$/, '');
const count = Number.parseInt(process.argv[3] || '50', 10);

async function timed(url) {
  const t0 = performance.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  await res.text();
  return { ok: res.ok, ms: performance.now() - t0 };
}

// Wake the instance first (free hosts sleep) so the cold start is not counted.
await timed(`${base}/health`).catch(() => null);

const times = [];
let failures = 0;
for (let i = 0; i < count; i += 1) {
  try {
    const r = await timed(`${base}/health`);
    if (!r.ok) failures += 1;
    times.push(r.ms);
  } catch {
    failures += 1;
  }
}
times.sort((a, b) => a - b);
const q = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(p * times.length))]);
console.log(`url: ${base}/health`);
console.log(`requests: ${count}, failures: ${failures}, success rate: ${(((count - failures) / count) * 100).toFixed(1)}%`);
console.log(`p50: ${q(0.5)} ms, p95: ${q(0.95)} ms, max: ${Math.round(times[times.length - 1])} ms`);
