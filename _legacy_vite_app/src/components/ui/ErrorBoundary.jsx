import React from 'react';
import { ShieldAlert, RotateCcw, Home } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('INVESTRA ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.href = '/';
  };

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('investra_portfolio_v1');
      localStorage.removeItem('investra_portfolio_v2');
      localStorage.removeItem('investra_watchlist_v1');
      localStorage.removeItem('investra_compare_v1');
    } catch {
      // ignore
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#030407] flex items-center justify-center p-4 text-[#F2F5FB] font-sans selection:bg-[#1558c9]/35">
          <div className="max-w-md w-full p-6 sm:p-8 rounded-2xl glass-3 border border-[#FF5C70]/35 shadow-[0_24px_60px_rgba(0,0,0,0.88)] text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FF5C70]/12 border border-[#FF5C70]/30 flex items-center justify-center text-[#FF5C70]">
              <ShieldAlert className="w-7 h-7" strokeWidth={1.5} />
            </div>

            <div className="space-y-1">
              <h2 className="font-serif text-2xl text-[#F2F5FB]">
                Application Encountered an Error
              </h2>
              <p className="text-xs text-[#A3ADC2] leading-relaxed">
                An unexpected client-side runtime exception occurred. Your portfolio cash and positions are stored safely in local memory.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-[11px] font-mono text-[#A3ADC2] text-left overflow-x-auto max-h-24">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
              <button
                onClick={this.handleReload}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Home className="w-3.5 h-3.5" strokeWidth={1.75} />
                Return to Dashboard
              </button>

              <button
                onClick={this.handleResetAndReload}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#FF5C70]/12 hover:bg-[#FF5C70]/20 text-[#FF5C70] border border-[#FF5C70]/30 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                Reset Demo &amp; Reload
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
