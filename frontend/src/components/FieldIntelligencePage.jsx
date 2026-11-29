import React, { useEffect, useState } from 'react';
import { Bookmark, Compass, ExternalLink, Globe, MapPin, Search, Sparkles } from 'lucide-react';
import { isFirebaseReady, saveFieldBriefToFirestore, subscribeFieldBriefs } from '../lib/firebase';

const PRESET_FACILITY_QUERIES = [
  '24-hour hospitals, trauma clinics, and pharmacies',
  'Municipal emergency relief shelters and community halls',
  'Clean drinking water stations and public clinics',
];

const PRESET_SITUATION_QUERIES = [
  'Mumbai heavy rainfall waterlogging flood ward advisories today',
  'Mumbai suburban rail and major road closure traffic alerts today',
  'BMC municipal disaster relief helpline and ward notices',
];

export default function FieldIntelligencePage({
  api,
  incidents = [],
  initialIncident = null,
  firebaseUser = null,
}) {
  const [selectedIncidentId, setSelectedIncidentId] = useState(
    initialIncident?.id ? String(initialIncident.id) : ''
  );
  const [facilityQuery, setFacilityQuery] = useState(
    initialIncident
      ? `Nearby hospitals, relief shelters, and pharmacies for ${initialIncident.type} incident`
      : PRESET_FACILITY_QUERIES[0]
  );
  const [facilityLat, setFacilityLat] = useState(
    initialIncident?.latitude ? String(initialIncident.latitude) : '19.0760'
  );
  const [facilityLon, setFacilityLon] = useState(
    initialIncident?.longitude ? String(initialIncident.longitude) : '72.8777'
  );
  const [facilityLoading, setFacilityLoading] = useState(false);
  const [facilityResult, setFacilityResult] = useState(null);
  const [facilityError, setFacilityError] = useState('');

  const [locationLabel, setLocationLabel] = useState('Mumbai, India');
  const [situationQuery, setSituationQuery] = useState(PRESET_SITUATION_QUERIES[0]);
  const [situationLoading, setSituationLoading] = useState(false);
  const [situationResult, setSituationResult] = useState(null);
  const [situationError, setSituationError] = useState('');

  const [savedBriefs, setSavedBriefs] = useState([]);
  const [savingKind, setSavingKind] = useState('');
  const [saveNotice, setSaveNotice] = useState('');

  useEffect(() => {
    if (!firebaseUser?.uid || !isFirebaseReady()) {
      return undefined;
    }
    const unsub = subscribeFieldBriefs(
      firebaseUser.uid,
      (items) => setSavedBriefs(items),
      (err) => console.warn('Saved briefs listener warning:', err.message)
    );
    return () => unsub();
  }, [firebaseUser?.uid]);

  const displayedBriefs = firebaseUser?.uid ? savedBriefs : [];

  const onIncidentChange = (incId) => {
    setSelectedIncidentId(incId);
    const inc = incidents.find((i) => String(i.id) === String(incId));
    if (inc) {
      setFacilityLat(String(inc.latitude ?? 19.076));
      setFacilityLon(String(inc.longitude ?? 72.8777));
      setFacilityQuery(`Hospitals, pharmacies, and relief shelters near ${inc.type} need #${inc.id}`);
    }
  };

  const runFacilitiesSearch = async () => {
    if (!facilityQuery.trim()) return;
    setFacilityLoading(true);
    setFacilityError('');
    try {
      const res = await api.post('/api/grounding/facilities', {
        query: facilityQuery.trim(),
        latitude: Number.parseFloat(facilityLat) || 19.076,
        longitude: Number.parseFloat(facilityLon) || 72.8777,
      });
      setFacilityResult(res.data);
    } catch (err) {
      setFacilityError(err?.response?.data?.detail || 'Maps grounding request failed.');
    } finally {
      setFacilityLoading(false);
    }
  };

  const runSituationBrief = async () => {
    if (!situationQuery.trim()) return;
    setSituationLoading(true);
    setSituationError('');
    try {
      const res = await api.post('/api/grounding/situation', {
        query: situationQuery.trim(),
        locationLabel: locationLabel.trim() || 'Mumbai, India',
      });
      setSituationResult(res.data);
    } catch (err) {
      setSituationError(err?.response?.data?.detail || 'Search grounding request failed.');
    } finally {
      setSituationLoading(false);
    }
  };

  const saveBrief = async (kind) => {
    setSavingKind(kind);
    setSaveNotice('');
    try {
      if (kind === 'facilities' && facilityResult) {
        await saveFieldBriefToFirestore({
          kind: 'facilities',
          query: facilityQuery,
          summaryText: facilityResult.text || 'Verified facilities summary',
          sourceTitles: (facilityResult.places || []).map((p) => p.title),
          sourceUrls: (facilityResult.places || []).map((p) => p.uri),
          latitude: Number.parseFloat(facilityLat) || 19.076,
          longitude: Number.parseFloat(facilityLon) || 72.8777,
        });
        setSaveNotice('Facility lookup saved to Firestore workspace.');
      } else if (kind === 'situation' && situationResult) {
        await saveFieldBriefToFirestore({
          kind: 'situation',
          query: situationQuery,
          summaryText: situationResult.text || 'Live situation brief',
          sourceTitles: (situationResult.sources || []).map((s) => s.title),
          sourceUrls: (situationResult.sources || []).map((s) => s.uri),
          latitude: Number.parseFloat(facilityLat) || 19.076,
          longitude: Number.parseFloat(facilityLon) || 72.8777,
        });
        setSaveNotice('Situation brief saved to Firestore workspace.');
      }
    } catch (err) {
      setSaveNotice(err?.message || 'Sign in with Google to save briefs to Firestore.');
    } finally {
      setSavingKind('');
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1320px] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
            Field Intelligence &amp; Grounding
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Verify nearby relief facilities with Google Maps Grounding and track real-time ward advisories via Google Search Grounding.
          </p>
        </div>
        {saveNotice && (
          <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
            {saveNotice}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel 1: Google Maps Grounding */}
        <section className="saas-panel p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Compass size={17} className="text-[#15803d]" />
                <h2 className="text-base font-bold text-zinc-900">Nearby Verified Facilities</h2>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Grounded against live Google Maps listings near an incident or coordinate.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
              Maps Grounding
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-1">
              <label htmlFor="fi-inc-select" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Incident anchor
              </label>
              <select
                id="fi-inc-select"
                value={selectedIncidentId}
                onChange={(e) => onIncidentChange(e.target.value)}
                className="w-full h-9 rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-900 outline-none focus:border-zinc-900"
              >
                <option value="">Custom coords</option>
                {incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    #{inc.id} · {inc.type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fi-lat" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Latitude
              </label>
              <input
                id="fi-lat"
                value={facilityLat}
                onChange={(e) => setFacilityLat(e.target.value)}
                className="w-full h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-mono text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="fi-lon" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Longitude
              </label>
              <input
                id="fi-lon"
                value={facilityLon}
                onChange={(e) => setFacilityLon(e.target.value)}
                className="w-full h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-mono text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fi-facility-query" className="block text-[11px] font-medium text-zinc-600 mb-1">
              Facility lookup query
            </label>
            <div className="flex gap-2">
              <input
                id="fi-facility-query"
                value={facilityQuery}
                onChange={(e) => setFacilityQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runFacilitiesSearch()}
                placeholder="e.g., 24-hour hospitals and pharmacies near Dharavi"
                className="flex-1 h-10 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
              />
              <button
                type="button"
                onClick={runFacilitiesSearch}
                disabled={facilityLoading || !facilityQuery.trim()}
                className="btn-green h-10 px-4 text-xs shrink-0"
              >
                <MapPin size={14} />
                {facilityLoading ? 'Checking...' : 'Find Facilities'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESET_FACILITY_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setFacilityQuery(q)}
                  className="text-[11px] px-2 py-1 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {facilityError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              {facilityError}
            </p>
          )}

          {facilityResult && (
            <div className="space-y-3 pt-2 border-t border-zinc-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-900">Verified response</span>
                {firebaseUser && (
                  <button
                    type="button"
                    onClick={() => saveBrief('facilities')}
                    disabled={savingKind === 'facilities'}
                    className="btn-outline h-7 px-2.5 text-[11px]"
                  >
                    <Bookmark size={12} />
                    {savingKind === 'facilities' ? 'Saving...' : 'Save brief'}
                  </button>
                )}
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-800 whitespace-pre-wrap leading-relaxed max-h-[240px] overflow-y-auto">
                {facilityResult.text || 'See verified Google Maps places below.'}
              </div>

              {Array.isArray(facilityResult.places) && facilityResult.places.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-zinc-600">
                    Google Maps Sources ({facilityResult.places.length})
                  </p>
                  <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto pr-1">
                    {facilityResult.places.map((place, idx) => (
                      <a
                        key={`${place.uri}-${idx}`}
                        href={place.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border border-zinc-200 bg-white hover:border-emerald-600 p-2.5 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900 truncate">{place.title}</span>
                          <ExternalLink size={12} className="text-emerald-700 shrink-0" />
                        </div>
                        {place.snippets?.map((s, sIdx) => (
                          <p key={sIdx} className="text-[11px] text-zinc-600 mt-1 line-clamp-2">
                            “{s.text}”{s.author ? ` — ${s.author}` : ''}
                          </p>
                        ))}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Panel 2: Google Search Grounding */}
        <section className="saas-panel p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Globe size={17} className="text-[#1b2430]" />
                <h2 className="text-base font-bold text-zinc-900">Live Ward Situation Brief</h2>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Real-time flood alerts, road closures, and municipal advisories grounded via Google Search.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 shrink-0">
              Search Grounding
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-1">
              <label htmlFor="fi-loc-label" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Region / City
              </label>
              <input
                id="fi-loc-label"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="w-full h-10 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="fi-situation-query" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Situational brief query
              </label>
              <div className="flex gap-2">
                <input
                  id="fi-situation-query"
                  value={situationQuery}
                  onChange={(e) => setSituationQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runSituationBrief()}
                  placeholder="Ward flood advisory, transit delays, municipal notice..."
                  className="flex-1 h-10 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={runSituationBrief}
                  disabled={situationLoading || !situationQuery.trim()}
                  className="btn-accent h-10 px-4 text-xs shrink-0"
                >
                  <Search size={14} />
                  {situationLoading ? 'Scanning...' : 'Get Brief'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_SITUATION_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setSituationQuery(q)}
                className="text-[11px] px-2 py-1 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {situationError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              {situationError}
            </p>
          )}

          {situationResult && (
            <div className="space-y-3 pt-2 border-t border-zinc-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-900">Grounded situational report</span>
                {firebaseUser && (
                  <button
                    type="button"
                    onClick={() => saveBrief('situation')}
                    disabled={savingKind === 'situation'}
                    className="btn-outline h-7 px-2.5 text-[11px]"
                  >
                    <Bookmark size={12} />
                    {savingKind === 'situation' ? 'Saving...' : 'Save brief'}
                  </button>
                )}
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-800 whitespace-pre-wrap leading-relaxed max-h-[240px] overflow-y-auto">
                {situationResult.text}
              </div>

              {Array.isArray(situationResult.sources) && situationResult.sources.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-zinc-600">
                    Web Citations ({situationResult.sources.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {situationResult.sources.map((src, idx) => (
                      <a
                        key={`${src.uri}-${idx}`}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:border-zinc-900 text-[11px] text-zinc-800"
                      >
                        <span className="truncate max-w-[200px]">{src.title}</span>
                        <ExternalLink size={11} className="text-zinc-500 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Saved Workspace Briefs from Firestore */}
      <section className="saas-panel p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-[#15803d]" />
            <h2 className="text-sm font-semibold text-zinc-900">Saved Workspace Briefs (Firestore)</h2>
          </div>
          <span className="text-[11px] text-zinc-500">
            {firebaseUser ? `${displayedBriefs.length} saved for ${firebaseUser.email}` : 'Sign in with Google to persist briefs'}
          </span>
        </div>

        {displayedBriefs.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No saved briefs yet. Run a Maps or Search Grounding lookup above and click “Save brief” while signed in with Google.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayedBriefs.map((brief) => (
              <div key={brief.id} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white border border-zinc-200 text-zinc-700">
                    {brief.kind}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {Number(brief.latitude).toFixed(3)}, {Number(brief.longitude).toFixed(3)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-zinc-900 line-clamp-1">{brief.query}</p>
                <p className="text-[11px] text-zinc-600 line-clamp-3 leading-relaxed">{brief.summaryText}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
