'use client'

import { useMemo } from 'react'
import { Card } from '@/components/ui/card'
import { PieChart, Pie, Cell, Legend, ResponsiveContainer } from 'recharts'

const demoData = [
  { name: 'Direct Traffic', value: 45 },
  { name: 'Organic', value: 30 },
  { name: 'Referral', value: 15 },
  { name: 'Other', value: 10 },
]

const COLORS = ['#7B61FF', '#F59E0B', '#10B981', '#EF4444']

type TrafficDonutChartProps = {
  /** Threat type → count from analyzed logs; omit for demo data. */
  data?: Record<string, number>
}

function recordToPieData(record: Record<string, number>) {
  return Object.entries(record)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
}

export function TrafficDonutChart({ data: threatCounts }: TrafficDonutChartProps) {
  const live = Boolean(threatCounts && Object.keys(threatCounts).length > 0)
  const chartData = useMemo(
    () => (live && threatCounts ? recordToPieData(threatCounts) : demoData),
    [live, threatCounts]
  )

  return (
    <Card className="p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-foreground">Traffic Distribution</h3>
        <p className="text-sm text-foreground/60 mt-1">
          {live ? 'Threats by type (uploaded log)' : 'Requests by source'}
        </p>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={2}
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${entry.name}-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Legend />
        </PieChart>
      </ResponsiveContainer>

      <div className="mt-6 space-y-2">
        {chartData.map((item, index) => (
          <div key={item.name} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="text-sm text-foreground/70">{item.name}</span>
            </div>
            <span className="text-sm font-semibold text-foreground">
              {live ? item.value.toLocaleString() : `${item.value}%`}
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}
