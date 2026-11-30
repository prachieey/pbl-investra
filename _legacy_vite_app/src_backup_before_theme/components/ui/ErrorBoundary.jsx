import React from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Investra AI] Uncaught runtime error caught by boundary:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    try {
      window.localStorage.removeItem('investra_portfolio_v2');
      window.localStorage.removeItem('investra_watchlist_v1');
      window.localStorage.removeItem('investra_compare_v1');
      window.localStorage.removeItem('investra_profiles_v1');
      window.localStorage.removeItem('investra_calls_v1');
    } catch {
      // ignore
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070C09] flex items-center justify-center p-4 text-[#EDEFE9] font-sans selection:bg-[#2BD48D]/25">
          <div className="max-w-md w-full p-6 sm:p-8 rounded-2xl glass-3 border border-[#F0716B]/30 shadow-[0_24px_60px_rgba(0,0,0,0.85)] text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F0716B]/15 border border-[#F0716B]/30 flex items-center justify-center text-[#F0716B]">
              <ShieldAlert className="w-7 h-7" strokeWidth={1.5} />
            </div>

            <div className="space-y-1">
              <h2 className="font-serif text-2xl text-[#EDEFE9]">
                Application Encountered an Error
              </h2>
              <p className="text-xs text-[#9AA59E] leading-relaxed">
                An unexpected client-side runtime exception occurred. Your portfolio cash and positions are stored safely in local memory.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-[11px] font-mono text-slate-400 text-left overflow-x-auto max-h-24">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
              <button
                onClick={this.handleReload}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-black flex items-center justify-center gap-2 transition-all shadow-[0_2px_14px_rgba(255,255,255,0.35)]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload Application
              </button>
              <button
                onClick={this.handleReset}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 transition-colors border border-white/10"
              >
                Reset App State
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
