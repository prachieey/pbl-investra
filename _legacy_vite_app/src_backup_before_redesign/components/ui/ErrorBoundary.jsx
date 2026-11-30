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
        <div className="min-h-screen bg-[#050507] flex items-center justify-center p-4 text-slate-100 font-sans selection:bg-[#00F2FE]/25">
          <div className="max-w-md w-full p-6 sm:p-8 rounded-2xl bg-[#0E0F14] border border-[#FF3366]/30 shadow-[0_0_30px_rgba(255,51,102,0.15)] text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FF3366]/15 border border-[#FF3366]/30 flex items-center justify-center text-[#FF3366]">
              <ShieldAlert className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold font-heading text-slate-100">
                Application Encountered an Error
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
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
