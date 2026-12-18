import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Ban,
  Bell,
  CalendarCheck,
  ChartLine,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Cloud,
  House,
  Map as MapIcon,
  MapPin,
  Search,
  TriangleAlert,
  UserRound,
  WifiOff,
  X,
} from 'lucide-react'
import type { Alerta, RespuestaAlertas, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { useAuth } from '../../hooks/useAuth'
import { detalleDeAlerta, nivelSeveridad } from '../../lib/alertas'
import { CIUDADES } from '../../lib/cities'
import { diaHoraDe, horaDe } from '../../lib/format'
import { irASeccion, navegar } from '../../lib/router'
import { IconoSeveridad } from '../alerts/AlertaCard'
import { AlertaIlustracion } from '../alerts/AlertaIlustracion'
import { AlertaModal } from '../alerts/AlertaModal'
import '../alerts/alertas.css'
import { BuscadorLugares } from '../hero/BuscadorLugares'
import { Avatar } from '../ui/Avatar'
import { AccountDrawer } from './AccountDrawer'

interface Props {
  ubicacion?: Ubicacion
  onSelectUbicacion?: (u: Ubicacion) => void
  alertas?: Estado<RespuestaAlertas>
  onIrAlerta?: () => void
  onReintentarAlertas?: () => void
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
  onReintentarAlertas,
  vistaActual,
  onCambiarVista,
}: Props) {
  const { usuario } = useAuth()

  const [cuentaAbierta, setCuentaAbierta] = useState(false)
  const [buscadorMovilAbierto, setBuscadorMovilAbierto] = useState(false)
  const [panelAlertasAbierto, setPanelAlertasAbierto] = useState(false)
  const [alertaModal, setAlertaModal] = useState<Alerta | null>(null)
  const [contraido, setContraido] = useState(false)
  const [seccionActiva, setSeccionActiva] = useState<string>('inicio')

  const buscadorInputRef = useRef<HTMLInputElement>(null)
  const campanaRef = useRef<HTMLDivElement>(null)

  const cerrarCuenta = useCallback(() => setCuentaAbierta(false), [])

  useEffect(() => {
    if (!panelAlertasAbierto) return
    const alClicFuera = (e: MouseEvent) => {
      if (alertaModal) return
      if (campanaRef.current && !campanaRef.current.contains(e.target as Node)) {
        setPanelAlertasAbierto(false)
      }
    }
    const alEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !alertaModal) {
        setPanelAlertasAbierto(false)
      }
    }
    document.addEventListener('mousedown', alClicFuera)
    document.addEventListener('keydown', alEscape)
    return () => {
      document.removeEventListener('mousedown', alClicFuera)
      document.removeEventListener('keydown', alEscape)
    }
  }, [panelAlertasAbierto, alertaModal])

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
  const alertasNoDisponibles =
    alertas?.status === 'error' || (alertas?.status === 'ready' && alertas.data.estado === 'no_disponible')
  const alertasSinCobertura = alertas?.status === 'ready' && alertas.data.estado === 'sin_cobertura'

  const irAAlertas = (e?: React.MouseEvent) => {
    e?.preventDefault()
    setPanelAlertasAbierto(false)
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

  const abrirDetalleAlerta = (a: Alerta) => {
    setPanelAlertasAbierto(false)
    setAlertaModal(a)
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
                <a
                  href="#alertas"
                  className="mp-alertbar__link"
                  onClick={(e) => {
                    e.preventDefault()
                    abrirDetalleAlerta(primeraAlerta)
                  }}
                >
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

              <div className="mp-bell-wrap" ref={campanaRef}>
                <button
                  type="button"
                  className="mp-icon-btn mp-bell-btn"
                  aria-label={
                    cantidadAlertas > 0
                      ? `Alertas, ${cantidadAlertas} ${cantidadAlertas === 1 ? 'activa' : 'activas'}`
                      : 'Alertas, sin alertas activas'
                  }
                  aria-haspopup="dialog"
                  aria-expanded={panelAlertasAbierto}
                  onClick={() => setPanelAlertasAbierto((v) => !v)}
                >
                  <Bell size={18} aria-hidden="true" />
                  {cantidadAlertas > 0 && (
                    <>
                      <span className="mp-bell-count" aria-hidden="true">
                        {cantidadAlertas > 9 ? '9+' : cantidadAlertas}
                      </span>
                      <span className="sr-only">{cantidadAlertas} alertas activas</span>
                    </>
                  )}
                </button>

                {panelAlertasAbierto && (
                  <div
                    className="mp-alertas-popover"
                    role="dialog"
                    aria-label={`Alertas actuales en ${ubicacion.nombre}`}
                  >
                    <div className="mp-alertas-popover__head">
                      <div className="mp-alertas-popover__titulo">
                        <strong>Alertas actuales</strong>
                        <span>{etiquetaUbicacion}</span>
                      </div>
                      <button
                        type="button"
                        className="mp-alertas-popover__cerrar"
                        aria-label="Cerrar panel de alertas"
                        onClick={() => setPanelAlertasAbierto(false)}
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mp-alertas-popover__cuerpo">
                      {(!alertas || alertas.status === 'loading') && (
                        <p className="mp-alertas-estado">Consultando alertas oficiales…</p>
                      )}

                      {alertasNoDisponibles && (
                        <div className="mp-alertas-estado mp-alertas-estado--error" role="alert">
                          <WifiOff size={18} aria-hidden="true" />
                          <div>
                            <strong>No se pudieron consultar las alertas</strong>
                            <p>No sabemos si hay alertas vigentes en este lugar.</p>
                            {onReintentarAlertas && (
                              <button
                                type="button"
                                className="btn btn--outline mp-alertas-estado__btn"
                                onClick={onReintentarAlertas}
                              >
                                Reintentar
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {alertasSinCobertura && (
                        <div className="mp-alertas-estado">
                          <Ban size={18} aria-hidden="true" />
                          <p>
                            Sin cobertura de alertas oficiales para este lugar (el servicio NWS cubre EE. UU.).
                          </p>
                        </div>
                      )}

                      {alertas?.status === 'ready' &&
                        alertas.data.estado === 'ok' &&
                        cantidadAlertas === 0 && (
                          <div className="mp-alertas-estado">
                            <CircleCheck size={18} aria-hidden="true" />
                            <p>Sin alertas vigentes en este lugar ahora mismo.</p>
                          </div>
                        )}

                      {cantidadAlertas > 0 && (
                        <ul className="mp-alertas-lista">
                          {alertasActivas.map((a, idx) => {
                            const detalle = detalleDeAlerta(a)
                            const nivel = nivelSeveridad(a.severidad)
                            return (
                              <li key={a.id ?? `${a.evento}-${idx}`}>
                                <button
                                  type="button"
                                  className="mp-alerta-item"
                                  aria-label={`Ver detalle de ${a.evento}`}
                                  onClick={() => abrirDetalleAlerta(a)}
                                >
                                  <AlertaIlustracion
                                    categoria={detalle.categoria}
                                    etiqueta={detalle.etiqueta}
                                    className="mp-alerta-item__svg"
                                    tamano="card"
                                    prefijoAlt="Miniatura de alerta"
                                  />
                                  <div className="mp-alerta-item__info">
                                    <span className="mp-alerta-item__evento">{a.evento}</span>
                                    <div className="mp-alerta-item__chips">
                                      <span className={`alerta-sev alerta-sev--${nivel}`}>
                                        <IconoSeveridad severidad={a.severidad} size={12} />
                                        <span>{a.severidad}</span>
                                      </span>
                                      {detalle.tipoInfo && (
                                        <span className="alerta-pill alerta-pill--tipo">
                                          {detalle.tipoInfo.corto}
                                        </span>
                                      )}
                                    </div>
                                    {a.expira && (
                                      <span className="mp-alerta-item__tiempo">
                                        Vence {diaHoraDe(a.expira)}
                                      </span>
                                    )}
                                  </div>
                                  <ChevronRight
                                    size={16}
                                    className="mp-alerta-item__flecha"
                                    aria-hidden="true"
                                  />
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>

                    {cantidadAlertas > 0 && (
                      <div className="mp-alertas-popover__pie">
                        <button type="button" className="mp-alertas-popover__ver-todas" onClick={irAAlertas}>
                          {esModoApp ? 'Ver alertas en Pronóstico' : 'Ir a la sección de alertas'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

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
      <AlertaModal alerta={alertaModal} onCerrar={() => setAlertaModal(null)} />
    </>
  )
}
