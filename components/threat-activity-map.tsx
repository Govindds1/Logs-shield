'use client'

import { GoogleMap, InfoWindow, useJsApiLoader } from '@react-google-maps/api'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { AUBERGINE_MAP_STYLE } from '@/lib/map-styles'
import type { SecurityAlert } from '@/lib/log-analysis'
import { cn } from '@/lib/utils'

const RED_MARKER_ICON = 'https://maps.gstatic.com/mapfiles/ms2/micons/red-dot.png'

const defaultCenter = { lat: 20, lng: 0 }

type ThreatMapMarkerProps = {
  map: google.maps.Map
  position: google.maps.LatLngLiteral
  onClick?: () => void
  title?: string
}

/** Classic Marker avoids requiring a Cloud Map ID (Advanced Markers need mapId). */
function ThreatMapMarker({ map, position, onClick, title }: ThreatMapMarkerProps) {
  const markerRef = useRef<google.maps.Marker | null>(null)
  const clickListenerRef = useRef<google.maps.MapsEventListener | null>(null)

  useEffect(() => {
    const marker = new google.maps.Marker({
      map,
      position,
      title,
      icon: RED_MARKER_ICON,
    })

    markerRef.current = marker
    if (onClick) {
      clickListenerRef.current = google.maps.event.addListener(marker, 'click', onClick)
    }

    return () => {
      clickListenerRef.current?.remove()
      clickListenerRef.current = null
      marker.setMap(null)
      markerRef.current = null
    }
  }, [map])

  useEffect(() => {
    const marker = markerRef.current
    if (!marker) return
    marker.setPosition(position)
    if (title !== undefined) marker.setTitle(title)
  }, [position, title])

  useEffect(() => {
    clickListenerRef.current?.remove()
    clickListenerRef.current = null
    if (!markerRef.current || !onClick) return
    clickListenerRef.current = google.maps.event.addListener(markerRef.current, 'click', onClick)
    return () => {
      clickListenerRef.current?.remove()
      clickListenerRef.current = null
    }
  }, [onClick])

  return null
}

function ufwLine(alert: SecurityAlert) {
  return alert.ufw_command?.trim() || `sudo ufw deny from ${alert.ip}`
}

function isPlottable(a: SecurityAlert): boolean {
  const g = a.geo
  if (!g) return false
  if (g.city === 'Unknown' && g.country === 'Unknown') return false
  if (g.lat === 0 && g.lng === 0) return false
  return Number.isFinite(g.lat) && Number.isFinite(g.lng)
}

export type ThreatActivityMapProps = {
  alerts: SecurityAlert[]
  className?: string
}

export function ThreatActivityMap({ alerts, className }: ThreatActivityMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'logguard-google-maps',
    googleMapsApiKey: apiKey,
  })

  const plottable = useMemo(
    () =>
      alerts
        .map((alert, index) => ({ alert, index }))
        .filter(({ alert }) => isPlottable(alert)),
    [alerts]
  )

  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [map, setMap] = useState<google.maps.Map | null>(null)

  const center = useMemo(() => {
    if (plottable.length === 0) return defaultCenter
    const g = plottable[0]!.alert.geo!
    return { lat: g.lat, lng: g.lng }
  }, [plottable])

  const onMapLoad = useCallback(
    (map: google.maps.Map) => {
      setMap(map)
      if (plottable.length === 0) return
      const bounds = new google.maps.LatLngBounds()
      for (const { alert } of plottable) {
        const g = alert.geo!
        bounds.extend({ lat: g.lat, lng: g.lng })
      }
      map.fitBounds(bounds, 48)
    },
    [plottable]
  )

  if (!apiKey) {
    return (
      <div
        className={cn(
          'rounded-xl border border-white/10 bg-black/25 min-h-[220px] lg:min-h-[300px] flex items-center justify-center text-white/50 text-sm px-6 text-center',
          className
        )}
      >
        Set <code className="text-white/70">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
        <code className="text-white/70">.env.local</code> to enable the threat map.
      </div>
    )
  }

  if (loadError) {
    return (
      <div
        className={cn(
          'rounded-xl border border-white/10 bg-black/25 min-h-[220px] flex items-center justify-center text-red-300/90 text-sm px-4 text-center',
          className
        )}
      >
        Could not load Google Maps. Check your API key and billing.
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div
        className={cn(
          'rounded-xl border border-white/10 bg-black/25 min-h-[220px] lg:min-h-[300px] flex items-center justify-center text-white/45 text-sm',
          className
        )}
      >
        Loading map…
      </div>
    )
  }

  if (plottable.length === 0) {
    return (
      <div
        className={cn(
          'rounded-xl border border-white/10 bg-black/25 min-h-[180px] flex items-center justify-center text-white/45 text-sm px-4 text-center',
          className
        )}
      >
        No geocoded locations for these alerts (private or unknown IPs). The table below still lists
        all threats.
      </div>
    )
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-white/10 overflow-hidden bg-[#0e1626] shadow-sm',
        className
      )}
    >
      <div className="h-[220px] sm:h-[260px] lg:h-[min(360px,45vh)] w-full">
        <GoogleMap
          mapContainerStyle={{ width: '100%', height: '100%' }}
          center={center}
          zoom={plottable.length === 1 ? 6 : 2}
          onLoad={onMapLoad}
          options={{
            styles: AUBERGINE_MAP_STYLE as google.maps.MapTypeStyle[],
            disableDefaultUI: false,
            zoomControl: true,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            backgroundColor: '#0e1626',
          }}
        >
          {plottable.map(({ alert, index }) => {
            const g = alert.geo!
            const pos = { lat: g.lat, lng: g.lng }
            const key = `${alert.ip}-${index}-${alert.timestamp}`
            return (
              <div key={key}>
                {map ? (
                  <ThreatMapMarker
                    map={map}
                    position={pos}
                    title={alert.ip}
                    onClick={() => setActiveKey(key)}
                  />
                ) : null}
                {activeKey === key ? (
                  <InfoWindow position={pos} onCloseClick={() => setActiveKey(null)}>
                    <div className="min-w-[140px] max-w-[220px] p-0.5 text-foreground">
                      <p className="font-mono text-xs font-semibold mb-2">{alert.ip}</p>
                      <p className="text-[11px] text-muted-foreground mb-2">
                        {alert.threat_type}
                        {g.city !== 'Unknown' || g.country !== 'Unknown'
                          ? ` · ${[g.city, g.country].filter((x) => x !== 'Unknown').join(', ')}`
                          : ''}
                      </p>
                      <button
                        type="button"
                        className="w-full rounded-md bg-[#7B61FF] hover:bg-[#6a52e5] text-white text-xs font-semibold py-2 px-3 transition-colors disabled:opacity-50"
                        disabled={!alert.ip || alert.ip === 'Unknown'}
                        onClick={() => {
                          void navigator.clipboard.writeText(ufwLine(alert))
                        }}
                      >
                        BAN IP
                      </button>
                      <p className="text-[10px] text-muted-foreground mt-1.5 font-mono break-all">
                        {ufwLine(alert)}
                      </p>
                    </div>
                  </InfoWindow>
                ) : null}
              </div>
            )
          })}
        </GoogleMap>
      </div>
    </div>
  )
}
