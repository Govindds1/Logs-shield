import { User, Activity } from 'lucide-react'

const accent = {
  purple: '#5D3FD3',
  cyan: '#60EFFF',
  pink: '#F8BBD0',
}

const barHeights = [72, 48, 88, 56, 64]
const barColors = [
  accent.purple,
  accent.pink,
  accent.cyan,
  accent.purple,
  accent.pink,
]

export function HeroDashboardPreview() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 md:gap-5 max-w-5xl mx-auto w-full">
      {/* Donut card */}
      <div
        className="lg:col-span-4 rounded-[1.25rem] bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.07)] border border-black/[0.04]"
      >
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#0c1027] mb-5">
          Traffic Distribution
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div
            className="relative h-[9.5rem] w-[9.5rem] shrink-0 rounded-full"
            style={{
              background: `conic-gradient(
                ${accent.purple} 0deg 252deg,
                ${accent.cyan} 252deg 306deg,
                ${accent.pink} 306deg 360deg
              )`,
            }}
          >
            <div className="absolute inset-[22%] flex items-center justify-center rounded-full bg-white shadow-inner">
              <span className="text-2xl font-bold tracking-tight text-[#0c1027]">+90%</span>
            </div>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm w-full sm:w-auto">
            {[
              { label: 'Direct Traffic', color: accent.purple },
              { label: 'Organic', color: accent.cyan },
              { label: 'Referral', color: accent.pink },
            ].map((row) => (
              <li key={row.label} className="flex items-center gap-2 text-[#4b5563]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
                {row.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bar chart card */}
      <div
        className="lg:col-span-5 rounded-[1.25rem] bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.07)] border border-black/[0.04]"
      >
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#0c1027] mb-5">
          Request Trends
        </p>
        <div className="flex gap-6">
          <ul className="flex flex-col justify-end gap-3 py-1 min-w-0 flex-1">
            {['Total Requests', 'Threats Detected', 'Resolved'].map((label, i) => (
              <li
                key={label}
                className="flex items-center gap-2 text-xs text-[#4b5563] truncate"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: [accent.purple, accent.pink, accent.cyan][i],
                  }}
                />
                {label}
              </li>
            ))}
          </ul>
          <div className="flex flex-1 items-end justify-between gap-1.5 h-[11rem] pt-2 border-b border-[#e5e7eb]">
            {barHeights.map((h, i) => (
              <div
                key={i}
                className="w-full max-w-[2.25rem] rounded-t-md transition-all"
                style={{
                  height: `${h}%`,
                  backgroundColor: barColors[i],
                  opacity: 0.92,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Stacked stat cards */}
      <div className="lg:col-span-3 flex flex-col gap-4">
        <div className="rounded-[1.25rem] bg-white p-5 shadow-[0_8px_32px_rgba(15,23,42,0.07)] border border-black/[0.04] flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[#6b7280] mb-2">
              Active Threats
            </p>
            <p className="text-3xl font-bold tracking-tight text-[#0c1027] tabular-nums">2,897</p>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${accent.purple}18`, color: accent.purple }}
          >
            <User className="h-5 w-5" strokeWidth={2} />
          </div>
        </div>
        <div
          className="rounded-[1.25rem] p-5 shadow-[0_8px_32px_rgba(93,63,211,0.25)] flex items-start justify-between gap-3 text-white"
          style={{
            background: `linear-gradient(135deg, ${accent.purple} 0%, #7c5cf0 50%, #5D3FD3 100%)`,
          }}
        >
          <div>
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-white/80 mb-2">
              Total Requests
            </p>
            <p className="text-3xl font-bold tracking-tight tabular-nums">124,978</p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <Activity className="h-5 w-5 text-white" strokeWidth={2} />
          </div>
        </div>
      </div>
    </div>
  )
}
