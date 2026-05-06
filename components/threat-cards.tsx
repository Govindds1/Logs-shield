'use client'

interface ThreatCardProps {
  ip: string
  threatType: string
  icon: React.ReactNode
}

function ThreatCard({ ip, threatType, icon }: ThreatCardProps) {
  return (
    <div className="bg-white/10 border border-white/20 rounded-lg p-4 flex items-center gap-4 backdrop-blur-sm hover:bg-white/15 transition-colors">
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-lg">
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-white font-medium text-sm">IP: {ip}</p>
        <p className="text-white/70 text-xs">{threatType}</p>
      </div>
      <div className="text-white/50 text-lg">→</div>
    </div>
  )
}

export function ThreatCards() {
  const threats = [
    { ip: '192.168.1.1', threatType: 'Brute Force Attack', icon: '🔑' },
    { ip: '10.0.0.5', threatType: 'SQL Injection', icon: '💉' },
    { ip: '172.16.0.42', threatType: 'XSS Attempt', icon: '⚡' },
    { ip: '203.0.113.89', threatType: 'DDoS Activity', icon: '🌊' },
  ]

  return (
    <div className="space-y-3">
      {threats.map((threat, index) => (
        <ThreatCard
          key={index}
          ip={threat.ip}
          threatType={threat.threatType}
          icon={threat.icon}
        />
      ))}
    </div>
  )
}
