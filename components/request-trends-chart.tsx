'use client'

import { useMemo } from 'react'
import { Card } from '@/components/ui/card'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const demoData = [
  { name: 'Mon', requests: 2400, threats: 240, resolved: 221 },
  { name: 'Tue', requests: 1398, threats: 221, resolved: 229 },
  { name: 'Wed', requests: 9800, threats: 229, resolved: 200 },
  { name: 'Thu', requests: 3908, threats: 200, resolved: 218 },
  { name: 'Fri', requests: 4800, threats: 218, resolved: 250 },
  { name: 'Sat', requests: 3800, threats: 250, resolved: 210 },
  { name: 'Sun', requests: 4300, threats: 210, resolved: 229 },
]

type RequestTrendsChartProps = {
  /** Bucket label → threat count from uploaded log; omit for demo data. */
  data?: Record<string, number>
}

export function RequestTrendsChart({ data: trendBuckets }: RequestTrendsChartProps) {
  const live = Boolean(trendBuckets && Object.keys(trendBuckets).length > 0)

  const chartData = useMemo(() => {
    if (!live || !trendBuckets) return demoData
    return Object.entries(trendBuckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, threats: count }))
  }, [live, trendBuckets])

  return (
    <Card className="p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-foreground">Request Trends</h3>
        <p className="text-sm text-foreground/60 mt-1">
          {live ? 'Threats by time bucket (uploaded log)' : 'Last 7 days activity'}
        </p>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis dataKey="name" stroke="#9CA3AF" />
          <YAxis stroke="#9CA3AF" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1A1A3A',
              border: '1px solid #E5E7EB',
              borderRadius: '8px',
              color: '#fff',
            }}
          />
          <Legend />
          {live ? (
            <Bar dataKey="threats" fill="#F59E0B" name="Threats detected" />
          ) : (
            <>
              <Bar dataKey="requests" fill="#7B61FF" name="Total Requests" />
              <Bar dataKey="threats" fill="#F59E0B" name="Threats Detected" />
              <Bar dataKey="resolved" fill="#10B981" name="Resolved" />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}
