import React from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ArrowRight, MapPin, Navigation, Send, Sparkles, X } from 'lucide-react';
import PlaceAutocompleteInput from './PlaceAutocompleteInput';

const ReportPage = ({
  reportTitle,
  reportDescription,
  reportCategory,
  reportSeverity,
  selectedPlace,
  setSelectedPlace,
  mapsApiKey = '',
  mapsQuotaExceeded = false,
  isSubmitting,
  setReportTitle,
  setReportDescription,
  setReportCategory,
  setReportSeverity,
  onSubmit,
  onOpenAgent,
}) => {
  const effectiveKey = (mapsApiKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  return (
    <div className="p-6 lg:p-8 max-w-[1100px]">
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
          Report Community Need
        </h1>
        <p className="text-sm text-zinc-600 mt-1">
          Submit a structured support request for immediate volunteer matching and dispatch.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 saas-panel p-6">
          <div className="space-y-5">
            <div>
              <label htmlFor="report-title" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Summary title
              </label>
              <input
                id="report-title"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="Brief need summary (e.g., Medicine needed near Ward 4)"
                className="w-full h-11 bg-white border border-zinc-200 rounded-lg px-3.5 text-sm text-zinc-900 focus:border-zinc-900 outline-none"
              />
            </div>

            {effectiveKey && !mapsQuotaExceeded && (
              <div>
                <p className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Pin landmark or address (optional — overrides GPS)
                </p>
                <APIProvider apiKey={effectiveKey} language="en" region="IN">
                  <PlaceAutocompleteInput
                    placeholder="Type ward, clinic, school, or railway station..."
                    onPlaceSelected={(place) => setSelectedPlace?.(place)}
                  />
                </APIProvider>
                {selectedPlace && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                    <span className="truncate">
                      Pinned: <strong>{selectedPlace.name || selectedPlace.address}</strong> (
                      {selectedPlace.latitude.toFixed(4)}, {selectedPlace.longitude.toFixed(4)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPlace?.(null)}
                      className="text-emerald-700 hover:text-emerald-950 p-0.5 cursor-pointer"
                      aria-label="Clear pinned landmark"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="report-description" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Details &amp; affected population
              </label>
              <textarea
                id="report-description"
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Provide context, affected families, local landmark, and immediate requirements..."
                className="w-full min-h-[150px] bg-white border border-zinc-200 rounded-lg p-3.5 text-sm text-zinc-900 focus:border-zinc-900 outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-category" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Category
                </label>
                <select
                  id="report-category"
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="w-full h-11 bg-white border border-zinc-200 rounded-lg px-3.5 text-sm font-medium text-zinc-900 outline-none focus:border-zinc-900 cursor-pointer"
                >
                  <option value="water">Water</option>
                  <option value="food">Food</option>
                  <option value="medical">Medical</option>
                  <option value="shelter">Shelter</option>
                  <option value="rescue">Rescue</option>
                </select>
              </div>
              <div>
                <label htmlFor="report-severity" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Urgency
                </label>
                <select
                  id="report-severity"
                  value={reportSeverity}
                  onChange={(e) => setReportSeverity(e.target.value)}
                  className="w-full h-11 bg-white border border-zinc-200 rounded-lg px-3.5 text-sm font-medium text-zinc-900 outline-none focus:border-zinc-900 cursor-pointer"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || !reportTitle.trim() || !reportDescription.trim()}
                className="btn-accent w-full h-11 text-sm"
              >
                <Send size={15} />
                {isSubmitting ? 'Submitting...' : 'Submit community need'}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="saas-panel p-5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="text-[#ea4e35]" size={16} />
              <h2 className="text-sm font-semibold text-zinc-900">Unstructured AI intake</h2>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed mb-4">
              Have a raw WhatsApp or field message? Paste it into AI Community Intake to auto-extract category, urgency, and headcount.
            </p>
            <button type="button" onClick={onOpenAgent} className="btn-outline w-full h-9 text-xs">
              Open AI Intake
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="saas-panel p-5">
            <div className="flex items-center gap-2 mb-3">
              <MapPin size={15} className="text-zinc-700" />
              <h2 className="text-sm font-semibold text-zinc-900">Location snapshot</h2>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-zinc-700">
                <span className="inline-flex items-center gap-1 text-zinc-500">
                  <Navigation size={12} /> Coordinate source
                </span>
                <span className="font-medium text-zinc-900">
                  {selectedPlace ? 'Pinned Place' : 'Browser GPS / Default'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Latitude</span>
                <span className="font-mono tabular-nums text-zinc-800">
                  {selectedPlace ? selectedPlace.latitude.toFixed(5) : '19.07 – 19.12'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Longitude</span>
                <span className="font-mono tabular-nums text-zinc-800">
                  {selectedPlace ? selectedPlace.longitude.toFixed(5) : '72.87 – 72.92'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-zinc-500 mt-3 leading-relaxed">
              Pinned Google Places coordinates or browser GPS route requests to the nearest available volunteer.
            </p>
          </div>

          <div className="saas-panel p-5">
            <h2 className="text-sm font-semibold text-zinc-900 mb-2.5">Data quality checklist</h2>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li>1. Include ward or landmark details.</li>
              <li>2. Mention people or families affected.</li>
              <li>3. State the exact supplies or medical help needed.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportPage;
