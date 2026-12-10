import { Fragment, useMemo } from 'react'
import L from 'leaflet'
import { CircleMarker, Marker, Polygon, Polyline } from 'react-leaflet'
import type { Ciclon } from '../../types'
import { COLOR_CATEGORIA, CORTO_CATEGORIA, nombreCategoria } from '../../lib/ciclones'

/** El mapa se repite hacia los lados: cada ciclón se dibuja en las tres copias visibles del mundo. */
const DESPLAZAMIENTOS = [-360, 0, 360]

/** Símbolo meteorológico de ciclón tropical: un ojo con dos brazos. */
const SIMBOLO =
  '<svg viewBox="-24 -24 48 48" width="40" height="40" aria-hidden="true">'
  + '<circle r="7" fill="#fff" stroke="currentColor" stroke-width="5"/>'
  + '<path fill="currentColor" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" '
  + 'd="M-2-8.5C3-19 15-21 21-16 13-17 7-13 5.5-6.5ZM2 8.5C-3 19-15 21-21 16-13 17-7 13-5.5 6.5Z"/></svg>'

function iconoCiclon(c: Ciclon): L.DivIcon {
  const color = COLOR_CATEGORIA[c.categoria]
  return L.divIcon({
    // En el hemisferio sur giran en el sentido de las agujas del reloj.
    className: c.actual.lat < 0 ? 'ciclon-icono ciclon-icono--sur' : 'ciclon-icono',
    html: `<span class="ciclon-icono__giro" style="color:${color}">${SIMBOLO}</span>`
      + `<span class="ciclon-icono__cat" style="background:${color}">${CORTO_CATEGORIA[c.categoria]}</span>`
      + `<span class="ciclon-icono__nombre">${c.nombre.replace(/[<>&"]/g, '')}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  })
}

interface Props {
  ciclones: Ciclon[]
  onElegir: (c: Ciclon, lon: number) => void
}

export function CapaCiclones({ ciclones, onElegir }: Props) {
  const iconos = useMemo(() => new Map(ciclones.map((c) => [c.id, iconoCiclon(c)])), [ciclones])

  return ciclones.map((c) => (
    <Fragment key={c.id}>
      {DESPLAZAMIENTOS.map((d) => {
        const mover = (lat: number, lon: number): L.LatLngTuple => [lat, lon + d]
        const color = COLOR_CATEGORIA[c.categoria]
        const pasada = c.trayectoria.map((p) => mover(p.lat, p.lon))
        const futura = [c.actual, ...c.pronostico].map((p) => mover(p.lat, p.lon))
        const etiqueta = `${c.nombre}: ${nombreCategoria(c.categoria, c.actual.lat, c.actual.lon)}, ${Math.round(c.actual.vientoKmh)} km/h`
        return (
          <Fragment key={d}>
            {c.cono.length > 2 && (
              <Polygon
                positions={c.cono.map(([lat, lon]) => mover(lat, lon))}
                pathOptions={{ color, weight: 1, opacity: 0.5, fillColor: color, fillOpacity: 0.12, dashArray: '4 4' }}
                interactive={false}
              />
            )}
            <Polyline positions={pasada} pathOptions={{ color: '#14213d', weight: 2.5, opacity: 0.55 }} interactive={false} />
            {c.pronostico.length > 0 && (
              <Polyline positions={futura} pathOptions={{ color, weight: 2.5, opacity: 0.9, dashArray: '6 6' }} interactive={false} />
            )}
            {c.trayectoria.map((p) => (
              <CircleMarker
                key={`o${p.fecha}`}
                center={mover(p.lat, p.lon)}
                radius={3.5}
                pathOptions={{ color: '#fff', weight: 1, fillColor: COLOR_CATEGORIA[p.categoria], fillOpacity: 1 }}
                interactive={false}
              />
            ))}
            {c.pronostico.map((p) => (
              <CircleMarker
                key={`p${p.fecha}`}
                center={mover(p.lat, p.lon)}
                radius={4}
                pathOptions={{ color: COLOR_CATEGORIA[p.categoria], weight: 2, fillColor: '#fff', fillOpacity: 1 }}
                interactive={false}
              />
            ))}
            <Marker
              position={mover(c.actual.lat, c.actual.lon)}
              icon={iconos.get(c.id)!}
              title={etiqueta}
              alt={etiqueta}
              keyboard
              zIndexOffset={1000}
              eventHandlers={{ click: () => onElegir(c, c.actual.lon + d) }}
            />
          </Fragment>
        )
      })}
    </Fragment>
  ))
}
