'use client'

import { Card } from '@/components/ui/card'

interface StatCardProps {
  label: string
  value: string | number
  description?: string
  className?: string
  variant?: 'default' | 'highlight'
}

export function StatCard({
  label,
  value,
  description,
  className = '',
  variant = 'default',
}: StatCardProps) {
  if (variant === 'highlight') {
    return (
      <Card className={`p-6 bg-gradient-to-br from-primary to-primary/80 ${className}`}>
        <div className="text-primary-foreground/70 text-sm font-medium mb-2">{label}</div>
        <div className="text-3xl font-bold text-primary-foreground mb-2">{value}</div>
        {description && <div className="text-primary-foreground/60 text-xs">{description}</div>}
      </Card>
    )
  }

  return (
    <Card className={`p-6 ${className}`}>
      <div className="text-foreground/70 text-sm font-medium mb-2">{label}</div>
      <div className="text-3xl font-bold text-foreground mb-2">{value}</div>
      {description && <div className="text-foreground/60 text-xs">{description}</div>}
    </Card>
  )
}
