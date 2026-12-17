import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell,
  CalendarCheck,
  ChartLine,
  ChevronDown,
  Cloud,
  House,
  Map as MapIcon,
  MapPin,
  Search,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react'
import type { RespuestaAlertas, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { useAuth } from '../../hooks/useAuth'
import { CIUDADES } from '../../lib/cities'
import { horaDe } from '../../lib/format'
import { irASeccion, navegar } from '../../lib/router'
import { BuscadorLugares } from '../hero/BuscadorLugares'
import { Avatar } from '../ui/Avatar'
import { AccountDrawer } from './AccountDrawer'

interface Props {
  ubicacion?: Ubicacion
  onSelectUbicacion?: (u: Ubicacion) => void
  alertas?: Estado<RespuestaAlertas>
  onIrAlerta?: () => void
  /** En /app permite sincronizar los enlaces del header con la vista activa del panel. */
  vistaActual?: string
  onCambiarVista?: (vista: string) => void
}

const enlacesHome = [
  { id: 'inicio', hash: '#inicio', label: 'Inicio', icon: House },
  { id: 'pronostico', hash: '#grafica', label: 'Pronóstico', icon: ChartLine },
  { id: 'mejor-dia', hash: '#mejor-dia', label: 'Mejor día', icon: CalendarCheck },
] as const

const enlacesApp = [
  { id: 'inicio', label: 'Inicio', icon: House },
  { id: 'pronostico', label: 'Pronóstico', icon: ChartLine },
  { id: 'mejor-dia', label: 'Mejor día', icon: CalendarCheck },
  { id: 'mapa', label: 'Mapa', icon: MapIcon },
] as const

function acortarTituloAlerta(evento: string): string {
  return evento.length > 42 ? `${evento.slice(0, 40).trimEnd()}…` : evento
}

export function Navbar({
  ubicacion = CIUDADES[0],
  onSelectUbicacion,
  alertas,
  onIrAlerta,
  vistaActual,
  onCambiarVista,
}: Props) {
  const { usuario } = useAuth()

  const [cuentaAbierta, setCuentaAbierta] = useState(false)
  const [buscadorMovilAbierto, setBuscadorMovilAbierto] = useState(false)
  const [contraido, setContraido] = useState(false)
  const [seccionActiva, setSeccionActiva] = useState<string>('inicio')

  const buscadorInputRef = useRef<HTMLInputElement>(null)

  const cerrarCuenta = useCallback(() => setCuentaAbierta(false), [])

  // Histéresis amplia en scroll; el header es fixed en Home para no alterar el flujo al contraerse.
  useEffect(() => {
    const alScroll = () => {
      const y = window.scrollY
      setContraido((prev) => (prev ? y > 30 : y > 90))
    }
    alScroll()
    window.addEventListener('scroll', alScroll, { passive: true })
    return () => window.removeEventListener('scroll', alScroll)
  }, [])

  const alertasActivas = alertas?.status === 'ready' ? alertas.data.alertas : []
  const cantidadAlertas = alertasActivas.length
  const primeraAlerta = alertasActivas[0]

  const irAAlertas = (e?: React.MouseEvent) => {
    e?.preventDefault()
    if (onIrAlerta) {
      onIrAlerta()
      return
    }
    if (onCambiarVista) {
      onCambiarVista('pronostico')
      return
    }
    irASeccion('#alertas')
  }

  const enfocarBuscador = () => {
    setBuscadorMovilAbierto(true)
    window.setTimeout(() => {
      buscadorInputRef.current?.focus()
      buscadorInputRef.current?.select()
    }, 30)
  }

  const manejarSeleccionCiudad = (u: Ubicacion) => {
    onSelectUbicacion?.(u)
    setBuscadorMovilAbierto(false)
    if (onCambiarVista) {
      onCambiarVista('pronostico')
    }
  }

  const esModoApp = Boolean(onCambiarVista)
  const activoActual = vistaActual ?? seccionActiva

  const navegarEnlace = (e: React.MouseEvent, id: string, hash?: string) => {
    e.preventDefault()
    if (esModoApp && onCambiarVista) {
      if (id === 'inicio') {
        navegar('/')
      } else {
        onCambiarVista(id)
      }
      return
    }
    setSeccionActiva(id)
    if (hash) irASeccion(hash)
  }

  const enlacesPrincipales = esModoApp
    ? enlacesApp
    : usuario
      ? [...enlacesHome, { id: 'mapa', hash: '/app', label: 'Mapa', icon: MapIcon }]
      : enlacesHome

  const paisUbicacion = ubicacion.codigoPais || ubicacion.pais
  const etiquetaUbicacion = paisUbicacion ? `${ubicacion.nombre}, ${paisUbicacion}` : ubicacion.nombre

  return (
    <>
      <header className={`mp-header-wrap${contraido ? ' mp-header-wrap--contraido' : ''}`}>
        <div className="mp-header">
          {primeraAlerta && (
            <div className="mp-alertbar" role="status">
              <div className="mp-alertbar__inner">
                <TriangleAlert size={16} aria-hidden="true" />
                <p className="mp-alertbar__text">
                  Alerta activa en <strong>{ubicacion.nombre}</strong>: {acortarTituloAlerta(primeraAlerta.evento)} hasta las{' '}
                  {horaDe(primeraAlerta.expira)}
                </p>
                <a href="#alertas" className="mp-alertbar__link" onClick={irAAlertas}>
                  Ver detalle
                </a>
              </div>
            </div>
          )}

          {/* Fila 1: Marca, buscador y cuenta */}
          <div className="mp-row1">
            <a
              href="/"
              className="mp-logo"
              aria-label="AtmosAlert, ir al inicio"
              onClick={(e) => {
                e.preventDefault()
                if (window.location.pathname === '/') irASeccion('#inicio')
                else navegar('/')
              }}
            >
              <span className="mp-logo__mark" aria-hidden="true">
                <Cloud size={18} />
              </span>
              <span className="mp-logo__text">AtmosAlert</span>
            </a>

            <div className={`mp-search-wrap${buscadorMovilAbierto ? ' mp-search-wrap--abierto' : ''}`}>
              <BuscadorLugares
                ubicacion={ubicacion}
                onSelect={manejarSeleccionCiudad}
                variante="header"
                placeholder="Busca una ciudad, un lugar o una actividad"
                inputRef={buscadorInputRef}
                mostrarRecientes={false}
              />
              {buscadorMovilAbierto && (
                <button
                  type="button"
                  className="mp-icon-btn mp-search-close"
                  aria-label="Cerrar buscador"
                  onClick={() => setBuscadorMovilAbierto(false)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mp-actions">
              <button
                type="button"
                className="mp-icon-btn mp-search-trigger"
                aria-label="Abrir buscador"
                aria-expanded={buscadorMovilAbierto}
                onClick={enfocarBuscador}
              >
                <Search size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="mp-icon-btn mp-bell-btn"
                aria-label={
                  cantidadAlertas > 0
                    ? `Alertas, ${cantidadAlertas} ${cantidadAlertas === 1 ? 'activa' : 'activas'}`
                    : 'Alertas, sin alertas activas'
                }
                onClick={() => irAAlertas()}
              >
                <Bell size={18} aria-hidden="true" />
                {cantidadAlertas > 0 && (
                  <>
                    <span className="mp-bell-dot" aria-hidden="true" />
                    <span className="sr-only">{cantidadAlertas} alertas activas</span>
                  </>
                )}
              </button>

              {usuario ? (
                <button
                  type="button"
                  className="mp-avatar-btn"
                  aria-label="Perfil y cuenta"
                  aria-haspopup="dialog"
                  aria-expanded={cuentaAbierta}
                  onClick={() => setCuentaAbierta(true)}
                >
                  <Avatar usuario={usuario} tamano={36} />
                </button>
              ) : (
                <>
                  <a
                    href="/login"
                    className="mp-login-btn"
                    onClick={(e) => {
                      e.preventDefault()
                      navegar('/login')
                    }}
                  >
                    Ingresar
                  </a>
                  <button
                    type="button"
                    className="mp-icon-btn"
                    aria-label="Abrir menú de perfil y cuenta"
                    aria-haspopup="dialog"
                    aria-expanded={cuentaAbierta}
                    onClick={() => setCuentaAbierta(true)}
                  >
                    <UserRound size={18} aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Filas 2 y 3 colapsables al hacer scroll */}
          <div className="mp-collapsible">
            <div className="mp-collapsible__inner">
              {/* Fila 2: Ubicación, navegación y favoritos */}
              <div className="mp-row2">
                <button
                  type="button"
                  className="mp-loc-btn"
                  onClick={enfocarBuscador}
                  aria-label={`Cambiar ubicación actual: ${etiquetaUbicacion}`}
                >
                  <MapPin size={16} className="mp-loc-btn__pin" aria-hidden="true" />
                  <span className="mp-loc-btn__lines">
                    <span className="mp-loc-btn__eyebrow">Pronóstico para</span>
                    <span className="mp-loc-btn__city">
                      {etiquetaUbicacion}
                      <ChevronDown size={14} aria-hidden="true" />
                    </span>
                  </span>
                </button>

                <nav aria-label="Principal" className="mp-nav">
                  <ul>
                    {enlacesPrincipales.map((item) => {
                      const esActivo = activoActual === item.id
                      const href = 'hash' in item ? (item.hash.startsWith('/') ? item.hash : `/${item.hash}`) : '/app'
                      return (
                        <li key={item.id}>
                          <a
                            href={href}
                            className={`mp-navlink${esActivo ? ' mp-navlink--activo' : ''}`}
                            aria-current={esActivo ? 'page' : undefined}
                            onClick={(e) => {
                              if ('hash' in item && item.hash === '/app') {
                                e.preventDefault()
                                navegar('/app')
                                return
                              }
                              navegarEnlace(e, item.id, 'hash' in item ? item.hash : undefined)
                            }}
                          >
                            {item.label}
                          </a>
                        </li>
                      )
                    })}
                  </ul>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navegación inferior en móvil */}
      <nav className="bottomnav" aria-label="Navegación inferior">
        <ul>
          {enlacesHome.map(({ id, hash, label, icon: Icon }) => {
            const esActivo = activoActual === id
            return (
              <li key={id}>
                <a
                  href={`/${hash}`}
                  className={`bottomnav__link${esActivo ? ' bottomnav__link--activo' : ''}`}
                  aria-current={esActivo ? 'page' : undefined}
                  onClick={(e) => navegarEnlace(e, id, hash)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      <AccountDrawer abierto={cuentaAbierta} onClose={cerrarCuenta} />
    </>
  )
}
