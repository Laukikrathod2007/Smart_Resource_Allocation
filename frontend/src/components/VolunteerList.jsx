import React, { useState } from 'react';
import { MapPin, MessageCircle, User } from 'lucide-react';

const STATE_LABELS = {
  offered: { text: 'Offer sent, awaiting reply', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  accepted: { text: 'On active task', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-medium text-zinc-700 hover:text-zinc-900 inline-flex items-center gap-1.5 cursor-pointer"
      >
        <MessageCircle size={14} className={volunteer.has_whatsapp ? 'text-emerald-600' : 'text-zinc-400'} />
        {volunteer.has_whatsapp ? 'WhatsApp enabled' : 'Add WhatsApp'}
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
          aria-label={`WhatsApp number for ${volunteer.name}`}
          className="flex-1 h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 font-mono"
        />
        <button
          type="button"
          disabled={busy || !value.trim()}
          onClick={() => save(value.trim())}
          className="btn-accent h-9 px-3 text-xs"
        >
          Save
        </button>
      </div>
      <div className="flex justify-between text-[11px]">
        {volunteer.has_whatsapp ? (
          <button type="button" disabled={busy} onClick={() => save('')} className="text-red-600 hover:underline">
            Remove number
          </button>
        ) : (
          <span className="text-zinc-500">Offers send to this number. Not shown again.</span>
        )}
        <button type="button" onClick={() => setOpen(false)} className="text-zinc-500 hover:text-zinc-900">
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-[11px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

const VolunteerList = ({ volunteers, tasks = [], dispatchStats, onSaveWhatsApp }) => {
  const openTaskByVolunteer = new Map(tasks.filter((t) => !t.completed_at).map((t) => [t.volunteer_id, t]));
  const minutes = dispatchStats?.median_minutes_to_accept;
  const rate = dispatchStats?.acceptance_rate_pct;

  return (
    <div className="space-y-6">
      <div className="saas-panel p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Matching &amp; WhatsApp dispatch</h2>
            <p className="text-xs text-zinc-600 mt-1">
              Score = <span className="font-semibold text-zinc-900">50% skill + 35% distance (&le; 50 km) + 15% reliability</span>.
              Declined or unanswered offers automatically advance to the next ranked volunteer.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
            <p className="text-xs text-zinc-500">On WhatsApp</p>
            <p className="text-xl font-bold font-display text-zinc-900 tabular-nums mt-1">
              {dispatchStats?.volunteers_on_whatsapp ?? 0} / {volunteers.length}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
            <p className="text-xs text-zinc-500">Offers accepted</p>
            <p className="text-xl font-bold font-display text-zinc-900 tabular-nums mt-1">
              {rate == null ? 'No data yet' : `${rate}%`}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
            <p className="text-xs text-zinc-500">Median time to accept</p>
            <p className="text-xl font-bold font-display text-zinc-900 tabular-nums mt-1">
              {minutes == null ? 'No data yet' : `${minutes} min`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {volunteers.map((v) => {
          const task = openTaskByVolunteer.get(v.id);
          const badge = task
            ? STATE_LABELS[task.state] || STATE_LABELS.accepted
            : v.is_available
            ? { text: 'Available', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
            : { text: 'Unavailable', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' };
          const reliability = Number.isFinite(v.reliability_score) ? Math.round(v.reliability_score * 100) : 0;
          const location = `${Number(v.latitude).toFixed(3)}, ${Number(v.longitude).toFixed(3)}`;
          const skillsText = String(v.skills || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .join(' · ');

          return (
            <div key={v.id} className="saas-card flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-zinc-100 rounded-lg flex items-center justify-center text-zinc-700 border border-zinc-200 shrink-0">
                      <User size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-900 truncate">{v.name}</h3>
                      <div className="flex items-center gap-1 text-zinc-500 mt-0.5">
                        <MapPin size={11} />
                        <span className="text-xs font-mono tabular-nums">{location}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-md border font-medium whitespace-nowrap ${badge.cls}`}>
                    {badge.text}
                    {task ? ` #${task.incident_id}` : ''}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between items-center mb-1.5 text-xs">
                      <span className="text-zinc-500">Reliability</span>
                      <span className="font-mono font-semibold text-zinc-900 tabular-nums">{reliability}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                      <div className="h-1.5 bg-zinc-900 rounded-full" style={{ width: `${reliability}%` }} />
                    </div>
                  </div>

                  <p className="text-xs text-zinc-600 capitalize">
                    <span className="text-zinc-400">Skills: </span>
                    {skillsText || 'General support'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100">
                {onSaveWhatsApp ? <WhatsAppEditor volunteer={v} onSave={onSaveWhatsApp} /> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default VolunteerList;
