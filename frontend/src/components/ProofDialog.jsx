import React, { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';

const MAX_MB = 5;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

export default function ProofDialog({ taskId, onCancel, onSubmit }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
    if (!ACCEPTED.includes(f.type)) return setError('Use a JPEG, PNG, or WebP photo.');
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Photo must be under ${MAX_MB} MB.`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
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
    <div
      className="fixed inset-0 z-50 bg-zinc-950/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-title"
    >
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="proof-title" className="font-display text-lg font-semibold text-zinc-900">
            Submit proof · Task #{taskId}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-8 w-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-500"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <label className="block rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center cursor-pointer hover:border-zinc-500 transition-colors">
          {preview ? (
            <img src={preview} alt="Proof preview" className="mx-auto max-h-48 rounded-lg object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-xs text-zinc-600">
              <Camera size={22} className="text-zinc-500" />
              <span>Take or choose a photo (JPEG, PNG, WebP · up to {MAX_MB} MB)</span>
            </span>
          )}
          <input type="file" accept={ACCEPTED.join(',')} capture="environment" onChange={pick} className="sr-only" />
        </label>

        <div className="mt-4">
          <label htmlFor="proof-notes" className="block text-xs font-medium text-zinc-700 mb-1.5">
            Completion notes
          </label>
          <textarea
            id="proof-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full rounded-lg border border-zinc-200 bg-white text-zinc-900 p-3 text-sm outline-none focus:border-zinc-900"
            placeholder="Describe what was delivered and how many people were assisted"
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-outline h-9 px-4 text-xs">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn-accent h-9 px-4 text-xs">
            {busy ? 'Uploading...' : 'Submit and close need'}
          </button>
        </div>
      </form>
    </div>
  );
}
