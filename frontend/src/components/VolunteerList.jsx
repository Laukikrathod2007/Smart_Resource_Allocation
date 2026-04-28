import React from 'react';
import { MapPin, MoreHorizontal, User } from 'lucide-react';

const VolunteerList = ({ volunteers, tasks = [] }) => {
  const activeVolunteerIds = new Set(tasks.filter((task) => !task.completed_at).map((task) => task.volunteer_id));
  return (
    <div className="space-y-4">
      <div className="bg-slate-900/75 border border-slate-700 rounded-xl p-5">
        <h2 className="text-lg font-semibold text-slate-100">Goal: Intelligent volunteer allocation for community support</h2>
        <p className="text-sm text-slate-300 mt-2">
          Matching Algorithm: <span className="font-semibold text-cyan-300">Match Score = Skill Match + Distance + Availability + Reliability</span>
        </p>
        <p className="text-sm text-slate-300 mt-2">
          Top-matching volunteers receive automatic notifications with support request details and one-click acceptance.
        </p>
        <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-xs uppercase tracking-widest text-emerald-200">Smart Matching Score</p>
          <p className="text-sm text-slate-200 mt-1">This score prioritizes volunteers who are best suited to solve the request quickly and reliably.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {volunteers.map((v) => {
          const isBusy = activeVolunteerIds.has(v.id);
          const reliability = Number.isFinite(v.reliability_score) ? Math.round(v.reliability_score * 100) : 0;
          const location = `${Number(v.latitude).toFixed(3)}, ${Number(v.longitude).toFixed(3)}`;

          return (
            <div key={v.id} className="bg-slate-900/70 border border-slate-700 rounded-xl p-4 backdrop-blur-sm">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-slate-200 border border-slate-700">
                    <User size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold leading-none mb-1 text-slate-100">{v.name}</h3>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <MapPin size={10} />
                      <span className="text-xs">{location}</span>
                    </div>
                  </div>
                </div>
                <div
                  className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    isBusy ? 'bg-amber-400/20 text-amber-300' : 'bg-emerald-400/20 text-emerald-300'
                  }`}
                >
                  {isBusy ? 'busy' : 'available'}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-slate-400">Reliability</span>
                    <span className="text-xs font-semibold text-slate-200">{reliability}%</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-2 bg-blue-500 rounded-full" style={{ width: `${reliability}%` }} />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {String(v.skills || '')
                    .split(',')
                    .filter(Boolean)
                    .map((skill, idx) => (
                    <span key={idx} className="px-2 py-1 bg-slate-800 text-xs text-slate-300 rounded-md border border-slate-700">
                      {skill.trim()}
                    </span>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isBusy ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                    <span className="text-xs text-slate-400">
                      {isBusy ? 'On active task' : 'Ready for support'}
                    </span>
                  </div>
                  <button className="text-slate-500 hover:text-slate-200 transition-colors">
                    <MoreHorizontal size={16} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default VolunteerList;
