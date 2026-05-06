'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'

const data = [
  { time: '00:00', sqli: 12, brute: 8, xss: 6, ddos: 4 },
  { time: '04:00', sqli: 18, brute: 14, xss: 9, ddos: 6 },
  { time: '08:00', sqli: 24, brute: 20, xss: 15, ddos: 10 },
  { time: '12:00', sqli: 32, brute: 28, xss: 22, ddos: 16 },
  { time: '16:00', sqli: 28, brute: 24, xss: 19, ddos: 13 },
  { time: '20:00', sqli: 22, brute: 18, xss: 13, ddos: 9 },
  { time: '24:00', sqli: 15, brute: 12, xss: 8, ddos: 5 },
]

export function ActiveThreatsChart() {
  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="time"
            stroke="rgba(255,255,255,0.6)"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="rgba(255,255,255,0.6)"
            style={{ fontSize: '12px' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(26, 26, 58, 0.95)',
              border: '1px solid rgba(123, 97, 255, 0.3)',
              borderRadius: '8px',
              color: '#fff',
            }}
          />
          <Line
            type="monotone"
            dataKey="sqli"
            stroke="#FF6B6B"
            strokeWidth={2}
            dot={false}
            name="SQL Injection"
          />
          <Line
            type="monotone"
            dataKey="brute"
            stroke="#4ECDC4"
            strokeWidth={2}
            dot={false}
            name="Brute Force"
          />
          <Line
            type="monotone"
            dataKey="xss"
            stroke="#FFE66D"
            strokeWidth={2}
            dot={false}
            name="XSS Attacks"
          />
          <Line
            type="monotone"
            dataKey="ddos"
            stroke="#95E1D3"
            strokeWidth={2}
            dot={false}
            name="DDoS"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
