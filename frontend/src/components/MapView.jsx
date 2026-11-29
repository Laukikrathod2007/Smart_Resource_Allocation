import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin, Navigation, Route as RouteIcon, Users } from 'lucide-react';
import PlaceAutocompleteInput from './PlaceAutocompleteInput';

const MUMBAI_CENTER = { lat: 19.076, lng: 72.8777 };

function reportTier2Quota(err) {
  const msg = String(err?.message || err || '');
  if (/429|quota|RESOURCE_EXHAUSTED|OverQuota|REQUEST_DENIED/i.test(msg)) {
    window.__gmpQuotaExceeded = true;
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: msg } }));
  }
}

function RiskAndImpactCircles({ incidents = [], riskZones = [] }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib?.Circle) return undefined;
    const created = [];

    for (const incident of incidents) {
      const lat = Number(incident?.latitude);
      const lng = Number(incident?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const people = Number(incident?.people_affected || 0);
      const radius = Math.min(1800, Math.max(120, people * 8));
      const color = Number(incident?.severity || 0) > 7 ? '#dc2626' : '#d97706';

      created.push(
        new mapsLib.Circle({
          map,
          center: { lat, lng },
          radius,
          strokeColor: color,
          strokeOpacity: 0.55,
          strokeWeight: 1.2,
          fillColor: color,
          fillOpacity: 0.1,
          clickable: false,
        })
      );
    }

    for (const zone of riskZones) {
      const lat = Number(zone?.latitude);
      const lng = Number(zone?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const radius = Math.min(2200, Math.max(350, Number(zone?.risk_score || 5) * 70));

      created.push(
        new mapsLib.Circle({
          map,
          center: { lat, lng },
          radius,
          strokeColor: '#ea4e35',
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: '#ea4e35',
          fillOpacity: 0.08,
          clickable: false,
        })
      );
    }

    return () => {
      for (const c of created) {
        c.setMap(null);
      }
    };
  }, [map, mapsLib, incidents, riskZones]);

  return null;
}

function DispatchRouteOverlay({ origin, destination, onRouteResult }) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef([]);
  const onResultRef = useRef(onRouteResult);

  useEffect(() => {
    onResultRef.current = onRouteResult;
  });

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib?.Route || !origin || !destination) {
      onResultRef.current?.(null);
      return undefined;
    }

    let cancelled = false;
    onResultRef.current?.({ loading: true, distanceKm: null, durationMin: null, error: null });

    const request = {
      origin: { lat: Number(origin.latitude), lng: Number(origin.longitude) },
      destination: { lat: Number(destination.latitude), lng: Number(destination.longitude) },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onResultRef.current?.({ loading: false, distanceKm: null, durationMin: null, error: 'No road route found.' });
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#15803d',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const distanceMeters = Number(primaryRoute.distanceMeters || 0);
        const durationMillis = Number(primaryRoute.durationMillis || 0);
        onResultRef.current?.({
          loading: false,
          distanceKm: (distanceMeters / 1000).toFixed(2),
          durationMin: Math.max(1, Math.round(durationMillis / 60000)),
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        reportTier2Quota(err);
        onResultRef.current?.({
          loading: false,
          distanceKm: null,
          durationMin: null,
          error: err?.message || 'Unable to compute route.',
        });
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin, destination]);

  return null;
}

function MapViewportFocus({ focusPoint }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusPoint) return;
    map.panTo({ lat: focusPoint.latitude, lng: focusPoint.longitude });
    map.setZoom(14);
  }, [map, focusPoint]);
  return null;
}

const MapView = ({
  incidents = [],
  riskZones = [],
  volunteers = [],
  mapsApiKey = '',
  mapsQuotaExceeded = false,
  onInspectFacilities,
}) => {
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectedVolunteer, setSelectedVolunteer] = useState(null);
  const [searchedPlace, setSearchedPlace] = useState(null);
  const [routeIncidentId, setRouteIncidentId] = useState('');
  const [routeVolunteerId, setRouteVolunteerId] = useState('');
  const [routeMetrics, setRouteMetrics] = useState(null);

  const effectiveKey = (mapsApiKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  const routeIncident = useMemo(
    () => incidents.find((i) => String(i.id) === String(routeIncidentId)) || null,
    [incidents, routeIncidentId]
  );
  const routeVolunteer = useMemo(
    () => volunteers.find((v) => String(v.id) === String(routeVolunteerId)) || null,
    [volunteers, routeVolunteerId]
  );

  if (mapsQuotaExceeded) {
    return (
      <div className="w-full h-full rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col items-center justify-center p-6 text-center">
        <MapPin size={28} className="text-amber-700 mb-2" />
        <p className="text-sm font-semibold text-amber-950">Google Maps display paused due to API quota</p>
        <p className="text-xs text-amber-800 mt-1 max-w-md">
          Incident coordinates, risk hotspots, and volunteer assignments remain accessible in the tables below.
        </p>
      </div>
    );
  }

  if (!effectiveKey) {
    return (
      <div className="w-full h-full rounded-xl border border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center p-6 text-center">
        <MapPin size={28} className="text-zinc-500 mb-2" />
        <p className="text-sm font-semibold text-zinc-800">Google Maps key initializing</p>
        <p className="text-xs text-zinc-500 mt-1 max-w-md">
          Ensure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> is configured for interactive map tiles and routing.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col gap-3">
      {/* Top interactive Places Search & Routes API Dispatch Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-white border border-zinc-200 rounded-xl p-3">
        <div className="lg:col-span-5">
          <p className="text-[11px] font-medium text-zinc-500 mb-1">Jump to ward or landmark (Places API)</p>
          <APIProvider apiKey={effectiveKey} language="en" region="IN">
            <PlaceAutocompleteInput
              placeholder="Search Mumbai ward, railway station, hospital..."
              onPlaceSelected={(place) => setSearchedPlace(place)}
            />
          </APIProvider>
        </div>

        <div className="lg:col-span-7 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
          <div className="flex-1 min-w-0">
            <label htmlFor="route-vol-select" className="block text-[11px] font-medium text-zinc-500 mb-1">
              Volunteer origin
            </label>
            <select
              id="route-vol-select"
              value={routeVolunteerId}
              onChange={(e) => setRouteVolunteerId(e.target.value)}
              className="w-full h-10 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="">Select volunteer...</option>
              {volunteers.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.is_available ? 'Free' : 'Busy'})
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-0">
            <label htmlFor="route-inc-select" className="block text-[11px] font-medium text-zinc-500 mb-1">
              Incident destination
            </label>
            <select
              id="route-inc-select"
              value={routeIncidentId}
              onChange={(e) => setRouteIncidentId(e.target.value)}
              className="w-full h-10 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="">Select community need...</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  #{inc.id} · {inc.type} (Urgency {inc.severity}/10)
                </option>
              ))}
            </select>
          </div>
          {routeMetrics && !routeMetrics.loading && routeMetrics.distanceKm && (
            <div className="h-10 px-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-semibold text-emerald-900 shrink-0 tabular-nums">
              <RouteIcon size={14} className="text-emerald-700" />
              <span>{routeMetrics.distanceKm} km · ~{routeMetrics.durationMin} min</span>
            </div>
          )}
          {routeMetrics?.loading && (
            <div className="h-10 px-3 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center text-xs text-zinc-600 shrink-0">
              Routing...
            </div>
          )}
        </div>
      </div>

      {/* Interactive Google Map Canvas */}
      <div className="flex-1 min-h-[420px] rounded-xl overflow-hidden relative border border-zinc-200 bg-white">
        <APIProvider apiKey={effectiveKey} language="en" region="IN">
          <GoogleMap
            defaultCenter={MUMBAI_CENTER}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            fullscreenControl={false}
            style={{ width: '100%', height: '100%' }}
          >
            <RiskAndImpactCircles incidents={incidents} riskZones={riskZones} />
            <MapViewportFocus focusPoint={searchedPlace} />
            <DispatchRouteOverlay
              origin={routeVolunteer}
              destination={routeIncident}
              onRouteResult={setRouteMetrics}
            />

            {searchedPlace && (
              <AdvancedMarker
                position={{ lat: searchedPlace.latitude, lng: searchedPlace.longitude }}
                title={searchedPlace.name || searchedPlace.address}
              >
                <Pin background="#4f46e5" glyphColor="#ffffff" borderColor="#312e81" />
              </AdvancedMarker>
            )}

            {volunteers.map((vol) => {
              const lat = Number(vol.latitude);
              const lng = Number(vol.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              return (
                <AdvancedMarker
                  key={`vol-${vol.id}`}
                  position={{ lat, lng }}
                  title={`${vol.name} (${vol.skills})`}
                  onClick={() => {
                    setSelectedVolunteer(vol);
                    setSelectedIncident(null);
                  }}
                >
                  <Pin
                    background={vol.is_available ? '#15803d' : '#64748b'}
                    glyphColor="#ffffff"
                    borderColor="#1b2430"
                    scale={0.85}
                  />
                </AdvancedMarker>
              );
            })}

            {incidents.map((incident) => {
              const lat = Number(incident.latitude);
              const lng = Number(incident.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              const isCritical = Number(incident.severity || 0) >= 8;
              const isResolved = incident.status === 'resolved';
              const bg = isResolved ? '#16a34a' : isCritical ? '#dc2626' : '#d97706';

              return (
                <AdvancedMarker
                  key={`inc-${incident.id}`}
                  position={{ lat, lng }}
                  title={`#${incident.id} ${incident.type}`}
                  onClick={() => {
                    setSelectedIncident(incident);
                    setSelectedVolunteer(null);
                  }}
                >
                  <Pin background={bg} glyphColor="#ffffff" borderColor="#1b2430" />
                </AdvancedMarker>
              );
            })}

            {selectedIncident && (
              <InfoWindow
                position={{
                  lat: Number(selectedIncident.latitude),
                  lng: Number(selectedIncident.longitude),
                }}
                onCloseClick={() => setSelectedIncident(null)}
              >
                <div className="p-1 text-zinc-900 min-w-[210px] max-w-[260px]">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold uppercase text-[11px] tracking-wide text-[#ea4e35]">
                      {selectedIncident.type}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">#{selectedIncident.id}</span>
                  </div>
                  <p className="text-xs text-zinc-700 leading-snug mb-2">{selectedIncident.description}</p>
                  <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-zinc-200 mb-2">
                    <span className={selectedIncident.severity >= 8 ? 'font-semibold text-red-700' : 'font-semibold text-amber-700'}>
                      Urgency {selectedIncident.severity}/10
                    </span>
                    <span className="text-zinc-500 capitalize">
                      {String(selectedIncident.status || '').replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRouteIncidentId(String(selectedIncident.id))}
                      className="flex-1 h-7 px-2 rounded bg-zinc-900 text-white text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Navigation size={11} />
                      Route
                    </button>
                    {onInspectFacilities && (
                      <button
                        type="button"
                        onClick={() => onInspectFacilities(selectedIncident)}
                        className="flex-1 h-7 px-2 rounded bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Compass size={11} />
                        Nearby help
                      </button>
                    )}
                  </div>
                </div>
              </InfoWindow>
            )}

            {selectedVolunteer && (
              <InfoWindow
                position={{
                  lat: Number(selectedVolunteer.latitude),
                  lng: Number(selectedVolunteer.longitude),
                }}
                onCloseClick={() => setSelectedVolunteer(null)}
              >
                <div className="p-1 text-zinc-900 min-w-[180px]">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Users size={12} className="text-emerald-700" />
                    <span className="text-xs font-semibold">{selectedVolunteer.name}</span>
                  </div>
                  <p className="text-[11px] text-zinc-600 mb-1.5">Skills: {selectedVolunteer.skills}</p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={selectedVolunteer.is_available ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                      {selectedVolunteer.is_available ? 'Available' : 'Assigned'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRouteVolunteerId(String(selectedVolunteer.id))}
                      className="px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-medium cursor-pointer"
                    >
                      Set origin
                    </button>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>

        <div className="absolute top-3 right-3 z-10 bg-white/95 px-3.5 py-2.5 rounded-lg border border-zinc-200 text-xs text-zinc-700 shadow-xs space-y-1.5 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" />
            <span>Critical Need (8–10)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
            <span>Moderate / High Need</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803d] shrink-0" />
            <span>Free Volunteer</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ea4e35] shrink-0" />
            <span>Hotspot Zone</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapView;
