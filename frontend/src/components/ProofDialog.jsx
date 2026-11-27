import React, { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';

const MAX_MB = 5;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

// Collects a photo and notes, then calls onSubmit({ file, notes }).
// onSubmit resolves to null on success or an error message to show.
export default function ProofDialog({ taskId, onCancel, onSubmit }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Release the preview object URL when the dialog closes.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    setError('');
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) return setError('Use a JPEG, PNG or WebP photo.');
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Photo must be under ${MAX_MB} MB.`);
    setFile(f);
    setPreview(URL.createObjectURL(f)); // previous URL is revoked by the effect cleanup
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Add a photo of the completed work.');
    if (notes.trim().length < 5) return setError('Notes need at least 5 characters.');
    setBusy(true);
    const message = await onSubmit({ file, notes: notes.trim() });
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="proof-title">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="proof-title" className="text-lg font-semibold text-slate-100">Submit proof for task #{taskId}</h2>
          <button type="button" onClick={onCancel} disabled={busy} className="h-8 w-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <label className="block rounded-xl border border-dashed border-slate-600 bg-slate-800/60 p-4 text-center cursor-pointer hover:border-slate-400">
          {preview ? (
            <img src={preview} alt="Proof preview" className="mx-auto max-h-48 rounded-lg object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-slate-300">
              <Camera size={22} />
              Take or choose a photo (JPEG, PNG, WebP, up to {MAX_MB} MB)
            </span>
          )}
          <input type="file" accept={ACCEPTED.join(',')} capture="environment" onChange={pick} className="sr-only" />
        </label>

        <label className="block mt-4 text-xs text-slate-400">
          Completion notes
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            rows={3}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 text-slate-100 p-3 text-sm outline-none"
            placeholder="What was delivered or done, and for how many people"
          />
        </label>

        {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="h-10 px-4 rounded-lg border border-slate-600 text-sm text-slate-200">Cancel</button>
          <button type="submit" disabled={busy} className="h-10 px-4 rounded-lg bg-emerald-600 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Uploading...' : 'Submit and close need'}
          </button>
        </div>
      </form>
    </div>
  );
}
