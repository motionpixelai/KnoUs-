import React from 'react';
import {AlertTriangle} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error.message || 'An unexpected error occurred.'};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B0D] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#141418] border border-white/15 p-7 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-6 h-6" />
              <h2 className="font-display text-xl font-bold">Something went wrong</h2>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed">
              We ran into an error communicating with the KnoUs database. Please refresh or return
              home.
            </p>
            <p className="text-xs font-mono text-zinc-500 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-sm font-semibold text-white cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
