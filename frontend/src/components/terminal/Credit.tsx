/** The chart library asks for this credit and link in place of its logo on the chart */
export default function Credit({ className }: { className: string }) {
  return (
    <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className={`text-xs text-muted hover:underline ${className}`}>
      TradingView Lightweight Charts™ © 2025 TradingView, Inc.
    </a>
  );
}
