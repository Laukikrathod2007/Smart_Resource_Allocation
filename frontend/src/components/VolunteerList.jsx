import React, { useState } from 'react';
import { MapPin, MessageCircle, User } from 'lucide-react';

const STATE_LABELS = {
  offered: { text: 'offer sent, waiting for reply', cls: 'bg-sky-400/20 text-sky-300' },
  accepted: { text: 'on a task', cls: 'bg-amber-400/20 text-amber-300' },
};

function WhatsAppEditor({ volunteer, onSave }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (number) => {
    setBusy(true);
    setError('');
    const message = await onSave(volunteer.id, number);
    setBusy(false);
    if (message) setError(message);
    else {
      setOpen(false);
      setValue('');
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5">
        <MessageCircle size={14} className={volunteer.has_whatsapp ? 'text-emerald-400' : 'text-slate-500'} />
        {volunteer.has_whatsapp ? 'WhatsApp on' : 'Add WhatsApp'}
      </button>
    );
  }
  return (
    <div className="w-full space-y-2">
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="+919812345678"
          inputMode="tel"
          className="flex-1 h-9 rounded-lg border border-slate-700 bg-slate-800 px-2 text-xs text-slate-100 outline-none"
        />
        <button disabled={busy || !value.trim()} onClick={() => save(value.trim())} className="h-9 px-3 rounded-lg bg-emerald-600 text-xs font-semibold text-white disabled:opacity-50">Save</button>
      </div>
      <div className="flex justify-between text-[11px]">
        {volunteer.has_whatsapp
          ? <button disabled={busy} onClick={() => save('')} className="text-rose-300">Remove number</button>
          : <span className="text-slate-500">Offers go to this number. It isn't shown again.</span>}
        <button onClick={() => setOpen(false)} className="text-slate-400">Cancel</button>
      </div>
      {error && <p role="alert" className="text-[11px] text-rose-300">{error}</p>}
    </div>
  );
}

const VolunteerList = ({ volunteers, tasks = [], dispatchStats, onSaveWhatsApp }) => {
  const openTaskByVolunteer = new Map(tasks.filter((t) => !t.completed_at).map((t) => [t.volunteer_id, t]));
  const minutes = dispatchStats?.median_minutes_to_accept;
  const rate = dispatchStats?.acceptance_rate_pct;

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/75 border border-slate-700 rounded-xl p-5">
        <h2 className="text-lg font-semibold text-slate-100">How volunteers are matched</h2>
        <p className="text-sm text-slate-300 mt-2">
          Score = <span className="font-semibold text-cyan-300">50% skill + 35% distance (within 50 km) + 15% reliability</span>.
          Volunteers with WhatsApp get the offer and reply YES, NO, or DONE with a photo. If they decline or don't
          answer in time, the next best volunteer is asked.
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
            <p className="text-xs text-slate-400">On WhatsApp</p>
            <p className="text-xl font-semibold text-white">{dispatchStats?.volunteers_on_whatsapp ?? 0} / {volunteers.length}</p>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
            <p className="text-xs text-slate-400">Offers accepted</p>
            <p className="text-xl font-semibold text-white">{rate == null ? 'No data yet' : `${rate}%`}</p>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
            <p className="text-xs text-slate-400">Median time to accept</p>
            <p className="text-xl font-semibold text-white">{minutes == null ? 'No data yet' : `${minutes} min`}</p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {volunteers.map((v) => {
          const task = openTaskByVolunteer.get(v.id);
          const badge = task
            ? STATE_LABELS[task.state] || STATE_LABELS.accepted
            : v.is_available
              ? { text: 'available', cls: 'bg-emerald-400/20 text-emerald-300' }
              : { text: 'unavailable', cls: 'bg-slate-500/20 text-slate-300' };
          const reliability = Number.isFinite(v.reliability_score) ? Math.round(v.reliability_score * 100) : 0;
          const location = `${Number(v.latitude).toFixed(3)}, ${Number(v.longitude).toFixed(3)}`;

          return (
            <div key={v.id} className="bg-slate-900/70 border border-slate-700 rounded-xl p-4 backdrop-blur-sm">
              <div className="flex items-start justify-between mb-4 gap-2">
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
                <div className={`text-[11px] px-2.5 py-1 rounded-full font-medium text-right ${badge.cls}`}>
                  {badge.text}{task ? ` #${task.incident_id}` : ''}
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
                  {String(v.skills || '').split(',').filter(Boolean).map((skill) => (
                    <span key={skill} className="px-2 py-1 bg-slate-800 text-xs text-slate-300 rounded-md border border-slate-700">
                      {skill.trim()}
                    </span>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-800">
                  {onSaveWhatsApp ? <WhatsAppEditor volunteer={v} onSave={onSaveWhatsApp} /> : null}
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
