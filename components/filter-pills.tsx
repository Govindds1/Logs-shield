'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

const FILTERS = [
  { id: 'last-24h', label: 'Last 24h' },
  { id: 'nginx', label: 'Nginx' },
  { id: 'apache', label: 'Apache' },
  { id: 'all-threats', label: 'All Threats' },
  { id: 'bot-activity', label: 'Bot Activity' },
]

export function FilterPills() {
  const [activeFilters, setActiveFilters] = useState<string[]>(['last-24h'])

  const toggleFilter = (id: string) => {
    setActiveFilters((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {FILTERS.map((filter) => (
        <button
          key={filter.id}
          onClick={() => toggleFilter(filter.id)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeFilters.includes(filter.id)
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground/70 hover:bg-muted/80'
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  )
}
