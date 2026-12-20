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
  Newspaper,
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
import {
  cargarAlertasLeidas,
  claveDeAlerta,
  contarNoLeidas,
  marcarAlertaLeida,
  ordenarAlertasPorSeveridad,
} from '../../lib/alertasLeidas'
import { CIUDADES } from '../../lib/cities'
import { horaDe } from '../../lib/format'
import { irASeccion, navegar, type Ruta } from '../../lib/router'
import { buscarLugares } from '../../services/api'
import { IconoSeveridad } from '../alerts/AlertaCard'
import { AlertaDetallePanel } from '../alerts/AlertaDetallePanel'
import { AlertaIlustracion } from '../alerts/AlertaIlustracion'
import '../alerts/alertas.css'
import { BuscadorLugares } from '../hero/BuscadorLugares'
import { Avatar } from '../ui/Avatar'
import { AccountDrawer } from './AccountDrawer'

interface Props {
  selectorTema?: React.ReactNode
  ubicacion?: Ubicacion
  onSelectUbicacion?: (u: Ubicacion) => void
  alertas?: Estado<RespuestaAlertas>
  onIrAlerta?: () => void
  onReintentarAlertas?: () => void
  alertasGlobales?: Estado<RespuestaAlertas>
  onReintentarAlertasGlobales?: () => void
  /** En /app permite sincronizar los enlaces del header con la vista activa del panel. */
  vistaActual?: string
  onCambiarVista?: (vista: string) => void
}

const enlacesHome = [
  { id: 'inicio', hash: '#inicio', label: 'Inicio', icon: House },
  { id: 'pronostico', hash: '#grafica', label: 'Pronóstico', icon: ChartLine },
  { id: 'mejor-dia', hash: '#mejor-dia', label: 'Mejor día', icon: CalendarCheck },
  { id: 'noticias', hash: '/noticias', label: 'Noticias', icon: Newspaper },
] as const

const enlacesApp = [
  { id: 'inicio', label: 'Inicio', icon: House },
  { id: 'pronostico', label: 'Pronóstico', icon: ChartLine },
  { id: 'mejor-dia', label: 'Mejor día', icon: CalendarCheck },
  { id: 'noticias', label: 'Noticias', icon: Newspaper },
  { id: 'mapa', label: 'Mapa', icon: MapIcon },
] as const

function acortarTituloAlerta(evento: string): string {
  return evento.length > 42 ? `${evento.slice(0, 40).trimEnd()}…` : evento
}

function primerTramoZona(zona?: string | null): string {
  return (zona ?? '').split(';')[0].trim()
}

function ubicacionDeAlerta(a: Alerta): Ubicacion | null {
  if (typeof a.latitud !== 'number' || typeof a.longitud !== 'number') return null
  const nombre = primerTramoZona(a.zona) || a.evento
  return {
    id: `alerta:${a.id ?? `${a.latitud.toFixed(3)},${a.longitud.toFixed(3)}`}`,
    nombre,
    pais: 'Estados Unidos',
    codigoPais: 'US',
    lat: a.latitud,
    lon: a.longitud,
  }
}

function ListaAlertas({
  alertas,
  mostrarZona = false,
  leidas,
  onElegir,
  onIrUbicacion,
}: {
  alertas: Alerta[]
  mostrarZona?: boolean
  leidas: Set<string>
  onElegir: (a: Alerta) => void
  onIrUbicacion?: (a: Alerta) => void
}) {
  return (
    <ul className="mp-alertas-lista">
      {alertas.map((a, idx) => {
        const detalle = detalleDeAlerta(a)
        const nivel = nivelSeveridad(a.severidad)
        const leida = leidas.has(claveDeAlerta(a))
        const etiqueta = `Ver detalle de ${a.evento}`
        const puedeIrUbicacion =
          Boolean(mostrarZona && onIrUbicacion) &&
          (typeof a.latitud === 'number' || Boolean(a.zona))
        return (
          <li
            key={a.id ?? `${a.evento}-${idx}`}
            className={`mp-alerta-card${leida ? ' mp-alerta-card--leida' : ''}`}
          >
            <button
              type="button"
              className="mp-alerta-item"
              aria-label={etiqueta}
              onClick={() => onElegir(a)}
            >
              <AlertaIlustracion
                categoria={detalle.categoria}
                etiqueta={detalle.etiqueta}
                className="mp-alerta-item__svg"
                tamano="card"
                prefijoAlt="Miniatura de alerta"
              />
              <div className="mp-alerta-item__info">
                <span className="mp-alerta-item__evento">
                  {!leida && <span className="mp-alerta-item__punto" aria-hidden="true" />}
                  <span>{a.evento}</span>
                </span>
                {mostrarZona && a.zona && (
                  <span className="mp-alerta-item__zona" title={a.zona}>
                    <MapPin size={11} aria-hidden="true" />
                    <span>{a.zona}</span>
                  </span>
                )}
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
                    hasta las {horaDe(a.expira)}
                  </span>
                )}
              </div>
              <ChevronRight
                size={16}
                className="mp-alerta-item__flecha"
                aria-hidden="true"
              />
            </button>
            {puedeIrUbicacion && onIrUbicacion && (
              <div className="mp-alerta-card__pie">
                <button
                  type="button"
                  className="mp-alerta-item__ubicacion-btn"
                  aria-label={`Ir a la ubicación de ${a.evento}`}
                  onClick={() => onIrUbicacion(a)}
                >
                  <MapPin size={13} aria-hidden="true" />
                  <span>Ir a la ubicación</span>
                </button>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function Navbar({
  selectorTema,
  ubicacion = CIUDADES[0],
  onSelectUbicacion,
  alertas,
  onIrAlerta,
  onReintentarAlertas,
  alertasGlobales,
  onReintentarAlertasGlobales,
  vistaActual,
  onCambiarVista,
}: Props) {
  const { usuario } = useAuth()

  const [cuentaAbierta, setCuentaAbierta] = useState(false)
  const [buscadorMovilAbierto, setBuscadorMovilAbierto] = useState(false)
  const [panelAlertasAbierto, setPanelAlertasAbierto] = useState(false)
  const [alertaPanel, setAlertaPanel] = useState<Alerta | null>(null)
  const [leidas, setLeidas] = useState<Set<string>>(() => cargarAlertasLeidas())
  const [contraido, setContraido] = useState(false)
  const [seccionActiva, setSeccionActiva] = useState<string>('inicio')

  const buscadorInputRef = useRef<HTMLInputElement>(null)
  const campanaRef = useRef<HTMLDivElement>(null)

  const cerrarCuenta = useCallback(() => setCuentaAbierta(false), [])

  useEffect(() => {
    if (!panelAlertasAbierto) return
    const alClicFuera = (e: MouseEvent) => {
      if (alertaPanel) return
      if (campanaRef.current && !campanaRef.current.contains(e.target as Node)) {
        setPanelAlertasAbierto(false)
      }
    }
    const alEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !alertaPanel) {
        setPanelAlertasAbierto(false)
      }
    }
    document.addEventListener('mousedown', alClicFuera)
    document.addEventListener('keydown', alEscape)
    return () => {
      document.removeEventListener('mousedown', alClicFuera)
      document.removeEventListener('keydown', alEscape)
    }
  }, [panelAlertasAbierto, alertaPanel])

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

  const alertasActivas = ordenarAlertasPorSeveridad(alertas?.status === 'ready' ? alertas.data.alertas : [])
  const cantidadAlertas = alertasActivas.length
  const primeraAlerta = alertasActivas[0]
  const alertasNoDisponibles =
    alertas?.status === 'error' || (alertas?.status === 'ready' && alertas.data.estado === 'no_disponible')
  const alertasSinCobertura = alertas?.status === 'ready' && alertas.data.estado === 'sin_cobertura'

  const idsLocales = new Set(alertasActivas.map((a) => a.id).filter(Boolean))
  const alertasGlobalesBrutas = alertasGlobales?.status === 'ready' ? alertasGlobales.data.alertas : []
  const alertasGlobalesLista = ordenarAlertasPorSeveridad(
    alertasGlobalesBrutas.filter((a) => !a.id || !idsLocales.has(a.id)),
  )
  const globalesNoDisponibles =
    alertasGlobales?.status === 'error' ||
    (alertasGlobales?.status === 'ready' && alertasGlobales.data.estado === 'no_disponible')
  const alertasContables = cantidadAlertas > 0 ? alertasActivas : alertasGlobalesLista
  const totalCampana = contarNoLeidas(alertasContables, leidas)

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
    setLeidas(marcarAlertaLeida(claveDeAlerta(a)))
    setPanelAlertasAbierto(false)
    setAlertaPanel(a)
  }

  const alIrPronosticoAlerta = async (a: Alerta) => {
    setLeidas(marcarAlertaLeida(claveDeAlerta(a)))
    if (!onSelectUbicacion) return
    const destino = ubicacionDeAlerta(a)
    if (destino) {
      setPanelAlertasAbierto(false)
      setAlertaPanel(null)
      manejarSeleccionCiudad(destino)
      return
    }

    const consulta = primerTramoZona(a.zona)
    if (consulta) {
      try {
        const res = await buscarLugares(consulta, 'US')
        const lugar = res.lugares[0]
        if (lugar) {
          setPanelAlertasAbierto(false)
          setAlertaPanel(null)
          manejarSeleccionCiudad({
            id: `alerta:${a.id ?? lugar.nombre}`,
            nombre: lugar.nombre,
            region: lugar.region || undefined,
            pais: lugar.pais || 'Estados Unidos',
            codigoPais: lugar.codigoPais || 'US',
            lat: lugar.latitud,
            lon: lugar.longitud,
          })
          return
        }
      } catch {
        /* si falla la búsqueda de respaldo, permanece en el detalle */
      }
    }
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
    if (hash && hash.startsWith('/')) {
      navegar(hash as Ruta)
      return
    }
    if (esModoApp && onCambiarVista) {
      if (id === 'inicio') {
        navegar('/')
      } else if (id === 'noticias') {
        navegar('/noticias')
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
              {selectorTema}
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
                    totalCampana > 0
                      ? `Alertas, ${totalCampana} ${totalCampana === 1 ? 'activa' : 'activas'}`
                      : alertasContables.length > 0
                        ? 'Alertas, todas leídas'
                        : 'Alertas, sin alertas activas'
                  }
                  aria-haspopup="dialog"
                  aria-expanded={panelAlertasAbierto}
                  onClick={() => setPanelAlertasAbierto((v) => !v)}
                >
                  <Bell size={18} aria-hidden="true" />
                  {totalCampana > 0 && (
                    <>
                      <span className="mp-bell-count" aria-hidden="true">
                        {totalCampana > 9 ? '9+' : totalCampana}
                      </span>
                      <span className="sr-only">{totalCampana} alertas activas sin leer</span>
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
                            <p>No hay alertas activas en este lugar.</p>
                          </div>
                        )}

                      {cantidadAlertas > 0 && (
                        <ListaAlertas
                          alertas={alertasActivas}
                          leidas={leidas}
                          onElegir={abrirDetalleAlerta}
                        />
                      )}

                      {alertasGlobales && (
                        <section className="mp-alertas-seccion" aria-label="Alertas vigentes en EE. UU. (NWS)">
                          <div className="mp-alertas-seccion__head">
                            <strong>Alertas vigentes en EE. UU. (NWS)</strong>
                            {alertasGlobalesLista.length > 0 && (
                              <span className="mp-alertas-seccion__cuenta">{alertasGlobalesLista.length}</span>
                            )}
                          </div>

                          {alertasGlobales.status === 'loading' && (
                            <p className="mp-alertas-estado">Consultando alertas destacadas del NWS…</p>
                          )}

                          {globalesNoDisponibles && (
                            <div className="mp-alertas-estado mp-alertas-estado--error" role="alert">
                              <WifiOff size={18} aria-hidden="true" />
                              <div>
                                <strong>No se pudieron consultar las alertas globales del NWS</strong>
                                <p>No sabemos qué alertas destacadas hay vigentes en este momento.</p>
                                {onReintentarAlertasGlobales && (
                                  <button
                                    type="button"
                                    className="btn btn--outline mp-alertas-estado__btn"
                                    onClick={onReintentarAlertasGlobales}
                                  >
                                    Reintentar alertas globales
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {alertasGlobales.status === 'ready' &&
                            alertasGlobales.data.estado === 'ok' &&
                            alertasGlobalesLista.length === 0 && (
                              <div className="mp-alertas-estado">
                                <CircleCheck size={18} aria-hidden="true" />
                                <p>No hay alertas destacadas adicionales del NWS en este momento.</p>
                              </div>
                            )}

                          {alertasGlobalesLista.length > 0 && (
                            <ListaAlertas
                              alertas={alertasGlobalesLista}
                              mostrarZona
                              leidas={leidas}
                              onElegir={abrirDetalleAlerta}
                              onIrUbicacion={onSelectUbicacion ? alIrPronosticoAlerta : undefined}
                            />
                          )}
                        </section>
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
                  href={hash.startsWith('/') ? hash : `/${hash}`}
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
      <AlertaDetallePanel
        alerta={alertaPanel}
        onCerrar={() => setAlertaPanel(null)}
        onVerPronosticoZona={onSelectUbicacion ? alIrPronosticoAlerta : undefined}
      />
    </>
  )
}
