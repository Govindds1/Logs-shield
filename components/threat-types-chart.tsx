'use client'

import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from 'recharts'
import { Card } from '@/components/ui/card'

const threatData = [
  { name: 'SQL Injection', value: 28, fill: '#7B61FF' },
  { name: 'Brute Force', value: 35, fill: '#FF6B35' },
  { name: 'XSS Attacks', value: 22, fill: '#4ECDC4' },
  { name: 'Scrapers', value: 15, fill: '#FFD93D' },
]

export function ThreatTypesChart() {
  return (
    <Card className="p-6">
      <h3 className="font-semibold text-foreground mb-4">Threat Types Detected</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={threatData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
          >
            {threatData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--background)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)',
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </Card>
  )
}
