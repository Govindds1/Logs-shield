'use client'

import { Card } from '@/components/ui/card'

interface FeatureCard {
  title: string
  description: string
  iconColor: string
  icon: string
}

const features: FeatureCard[] = [
  {
    title: 'Advanced Pattern Matching',
    description: 'Detect SQLi, XSS, and other injection attacks with intelligent pattern recognition algorithms.',
    iconColor: 'bg-blue-100',
    icon: '🔍',
  },
  {
    title: 'Brute Force Detection',
    description: 'Automatically identify and block suspicious login attempts and credential-based attacks.',
    iconColor: 'bg-orange-100',
    icon: '🛡️',
  },
  {
    title: 'GeoIP Lookup',
    description: 'Analyze request origins and identify geographical anomalies in your traffic patterns.',
    iconColor: 'bg-green-100',
    icon: '🌍',
  },
]

export function FeatureCards() {
  return (
    <div className="mb-12">
      <h2 className="text-2xl font-bold text-foreground mb-6">Features to Get Started With</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((feature, index) => (
          <Card key={index} className="p-6">
            <div className={`w-12 h-12 ${feature.iconColor} rounded-full flex items-center justify-center mb-4 text-xl`}>
              {feature.icon}
            </div>
            <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
            <p className="text-sm text-foreground/70">{feature.description}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
