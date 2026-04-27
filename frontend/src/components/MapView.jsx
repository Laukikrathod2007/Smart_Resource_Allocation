import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icons in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const MapView = ({ incidents = [], riskZones = [] }) => {
  const center = [19.0760, 72.8777];
  const safeRadius = (peopleAffected) => {
    const value = Number(peopleAffected || 0);
    // Clamp for visual stability; prevents full-map masking.
    return Math.min(1800, Math.max(120, value * 8));
  };
  
  return (
    <div className="w-full h-full rounded-xl overflow-hidden relative border border-slate-700">
      <MapContainer center={center} zoom={12} scrollWheelZoom={true} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />
        
        {incidents.map((incident) => (
          <React.Fragment key={incident.id}>
            <Marker position={[incident.latitude, incident.longitude]}>
              <Popup>
                <div className="p-2 text-slate-800">
                  <h4 className="font-bold uppercase text-xs text-primary-600 mb-1">{incident.type}</h4>
                  <p className="font-medium text-sm mb-2">{incident.description}</p>
                  <div className="flex justify-between items-center text-xs">
                    <span className={`px-2 py-0.5 rounded-full ${
                      incident.severity > 7 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      Severity: {incident.severity}
                    </span>
                    <span className="text-slate-400 capitalize">{incident.status}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
            <Circle 
              center={[incident.latitude, incident.longitude]}
              pathOptions={{ 
                color: incident.severity > 7 ? '#ef4444' : '#eab308', 
                fillColor: incident.severity > 7 ? '#ef4444' : '#eab308',
                fillOpacity: 0.1 
              }}
              radius={safeRadius(incident.people_affected)} 
            />
          </React.Fragment>
        ))}

        {riskZones.map((zone, idx) => (
          <Circle
            key={`risk-${idx}`}
            center={[zone.latitude, zone.longitude]}
            pathOptions={{
              color: '#8b5cf6',
              fillColor: '#8b5cf6',
              fillOpacity: 0.08,
            }}
            radius={Math.min(2200, Math.max(350, zone.risk_score * 70))}
          />
        ))}
      </MapContainer>
      
      {/* Legend Override */}
      <div className="absolute top-4 right-4 z-[1000] bg-slate-900/90 p-3 rounded-xl border border-slate-700 text-xs text-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-rose-500"></div>
          Critical
        </div>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-amber-500"></div>
          Medium/High
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-violet-500"></div>
          Predicted Risk Zone
        </div>
      </div>
    </div>
  );
};

export default MapView;
