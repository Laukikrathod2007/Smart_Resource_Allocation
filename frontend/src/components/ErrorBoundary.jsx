import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    let displayMessage = 'An unexpected workspace error occurred.';
    const raw = error?.message || '';
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.operationType && parsed?.error) {
        displayMessage = `Firestore ${parsed.operationType} error on ${parsed.path || 'collection'}: ${parsed.error}`;
      }
    } catch {
      if (raw) displayMessage = raw;
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error, info) {
    console.error('Workspace ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#eef1f5] text-[#1b2430] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-red-700">
              <AlertTriangle size={20} className="shrink-0" />
              <h2 className="font-display text-base font-bold">Workspace Error</h2>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="btn-accent h-9 px-4 text-xs"
            >
              <RotateCcw size={13} />
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
