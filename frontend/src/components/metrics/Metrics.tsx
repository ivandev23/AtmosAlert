import { Droplets, CloudRain, Sun, Wind } from 'lucide-react'
import type { Pronostico } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { nivelUv } from '../../lib/weather'
import { Reveal } from '../ui/Reveal'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'
import { AnimatedNumber } from '../ui/AnimatedNumber'

export function Metrics({ pronostico, onRetry }: { pronostico: Estado<Pronostico>; onRetry: () => void }) {
  if (pronostico.status === 'loading') {
    return (
      <ul className="metrics" aria-label="Cargando métricas">
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            <Skeleton className="skeleton--metric" />
          </li>
        ))}
      </ul>
    )
  }
  if (pronostico.status === 'error') {
    return <ErrorCard titulo="No se pudieron cargar las métricas" mensaje={pronostico.message} onRetry={onRetry} />
  }

  const { actual, dias } = pronostico.data
  const hoy = dias[0]
  const items = [
    { icon: CloudRain, label: 'Lluvia', valor: hoy.probabilidadLluvia, sufijo: '%', nota: 'Probabilidad hoy' },
    { icon: Wind, label: 'Viento', valor: actual.vientoKmh, sufijo: ' km/h', nota: 'Ahora' },
    { icon: Droplets, label: 'Humedad', valor: actual.humedad, sufijo: '%', nota: 'Relativa' },
    { icon: Sun, label: 'UV', valor: hoy.uv, sufijo: '', nota: `${nivelUv(hoy.uv)} hoy` },
  ]

  return (
    <ul className="metrics" aria-label="Métricas del clima">
      {items.map(({ icon: Icon, label, valor, sufijo, nota }, i) => (
        <li key={label}>
          <Reveal delay={i * 0.08}>
            <div className="card card--hover metric">
              <Icon size={22} aria-hidden="true" />
              <span className="metric__label">{label}</span>
              <span className="metric__value">
                <AnimatedNumber value={valor} suffix={sufijo} />
              </span>
              <span className="metric__note">{nota}</span>
            </div>
          </Reveal>
        </li>
      ))}
    </ul>
  )
}
