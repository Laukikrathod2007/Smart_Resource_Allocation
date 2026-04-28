import React from 'react';
import { Sparkles, Send, MapPin, BrainCircuit, Navigation } from 'lucide-react';

function Card({ children, className = '' }) {
  return <div className={`bg-slate-900/70 border border-slate-700 rounded-2xl p-8 shadow-sm ${className}`}>{children}</div>;
}

const ReportPage = ({
  reportTitle,
  reportDescription,
  reportCategory,
  reportSeverity,
  isSubmitting,
  setReportTitle,
  setReportDescription,
  setReportCategory,
  setReportSeverity,
  onSubmit,
  onOpenAgent,
}) => {
  return (
    <div className="p-8 mt-10">
      <div className="max-w-4xl">
        <div className="mb-10">
          <h1 className="text-4xl font-bold text-slate-100 tracking-tight">Report Community Need</h1>
          <p className="text-slate-300 font-medium mt-1">Submit a new support request for smart volunteer assignment</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Card>
              <div className="space-y-6">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Title</label>
                  <input
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="Brief need summary (e.g., Medicine needed near Ward 4)"
                    className="w-full h-12 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm text-slate-100 focus:ring-2 focus:ring-blue-500/40 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Description</label>
                  <textarea
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder="Provide context, affected families, local landmark, and immediate requirements..."
                    className="w-full min-h-[160px] bg-slate-800 border border-slate-700 rounded-xl p-4 text-sm text-slate-100 focus:ring-2 focus:ring-blue-500/40 outline-none transition-all resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Category</label>
                    <select
                      value={reportCategory}
                      onChange={(e) => setReportCategory(e.target.value)}
                      className="w-full h-12 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-100 outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/40 transition-all"
                    >
                      <option value="water">Water</option>
                      <option value="food">Food</option>
                      <option value="medical">Medical</option>
                      <option value="shelter">Shelter</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Urgency</label>
                    <select
                      value={reportSeverity}
                      onChange={(e) => setReportSeverity(e.target.value)}
                      className="w-full h-12 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-100 outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/40 transition-all"
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    onClick={onSubmit}
                    disabled={isSubmitting}
                    className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-100 flex items-center justify-center gap-3 transition-all disabled:opacity-50"
                  >
                    <Send size={18} />
                    {isSubmitting ? 'Submitting...' : 'Submit Community Need'}
                  </button>
                </div>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-6">
                 <Sparkles className="text-blue-400" size={18} />
                 <h2 className="text-xs font-bold text-slate-100 uppercase tracking-widest">AI Assist</h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-6 font-medium">
                Use AI Community Intake to auto-extract urgency, category, and suggested volunteer routing.
              </p>
              <button
                onClick={onOpenAgent}
                className="w-full h-11 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-300 text-xs font-semibold uppercase tracking-widest hover:bg-blue-500/20 transition-all"
              >
                Open AI Intake
              </button>
            </Card>

            <div className="bg-slate-900/80 rounded-2xl p-6 text-white shadow-xl border border-slate-700">
               <div className="flex items-center gap-3 mb-6">
                 <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <MapPin size={16} />
                 </div>
                 <h2 className="text-xs font-bold uppercase tracking-widest">Location Snapshot</h2>
               </div>
               <div className="h-32 bg-slate-800 rounded-xl border border-slate-700 p-4 mb-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1"><Navigation size={14} /> Coverage Area</span>
                    <span>Mumbai Region</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Latitude</span>
                    <span>19.07 - 19.12</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Longitude</span>
                    <span>72.87 - 72.92</span>
                  </div>
               </div>
               <p className="text-[10px] text-slate-400 font-medium">
                 Coordinates are attached automatically so community needs can be routed to the nearest volunteers.
               </p>
            </div>

            <div className="bg-slate-900/80 rounded-2xl p-6 text-white shadow-xl border border-slate-700">
              <div className="flex items-center gap-2 mb-3">
                <BrainCircuit size={16} className="text-cyan-300" />
                <h2 className="text-xs font-bold uppercase tracking-widest">Data Quality Checklist</h2>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li>- Add location landmark and nearest road.</li>
                <li>- Mention affected families or people estimate.</li>
                <li>- Mention the exact support required.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportPage;
