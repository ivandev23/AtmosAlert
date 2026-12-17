import { Fragment, useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import { MARES } from '../../lib/mares'

const DESPLAZAMIENTOS = [-360, 0, 360]

function crearIcono(nombre: string): L.DivIcon {
  return L.divIcon({
    className: 'mapa-mar',
    html: `<span>${nombre}</span>`,
    iconSize: [180, 24],
    iconAnchor: [90, 12],
  })
}

export function CapaMares() {
  const iconos = useMemo(
    () => new Map(MARES.map((mar) => [mar.nombre, crearIcono(mar.nombre)])),
    [],
  )

  return (
    <>
      {MARES.map((mar) => (
        <Fragment key={mar.nombre}>
          {DESPLAZAMIENTOS.map((desplazamiento) => (
            <Marker
              key={desplazamiento}
              position={[mar.lat, mar.lon + desplazamiento]}
              icon={iconos.get(mar.nombre)!}
              interactive={false}
              keyboard={false}
            />
          ))}
        </Fragment>
      ))}
    </>
  )
}
