import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Languages,
  MapPin,
  Newspaper,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react'
import type { Alerta, NoticiaClima, RespuestaNoticias } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { detalleDeAlerta, nivelSeveridad } from '../../lib/alertas'
import { etiquetaTema, temaDeAlerta } from '../../lib/alertasLeidas'
import { diaHoraDe, horaDe } from '../../lib/format'
import { navegar } from '../../lib/router'
import { getNoticias } from '../../services/api'
import { IconoSeveridad } from './AlertaCard'
import { AlertaIlustracion } from './AlertaIlustracion'
import { CuerpoOficial } from './CuerpoOficial'
import './alertas.css'

interface Props {
  alerta: Alerta | null
  onCerrar: () => void
  onVerPronosticoZona?: (alerta: Alerta) => void
}

function TarjetaNoticiaRelacionada({
  noticia,
  alerta,
}: {
  noticia: NoticiaClima
  alerta: Alerta
}) {
  const [errorImg, setErrorImg] = useState(false)
  const detalle = detalleDeAlerta(alerta)

  return (
    <a
      href={noticia.enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="alerta-noticia-card"
    >
      <div className="alerta-noticia-card__media">
        {noticia.imagenUrl && !errorImg ? (
          <img
            src={noticia.imagenUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setErrorImg(true)}
          />
        ) : (
          <AlertaIlustracion
            categoria={detalle.categoria}
            etiqueta={detalle.etiqueta}
            tamano="card"
            className="alerta-noticia-card__svg"
            prefijoAlt="Imagen de referencia"
          />
        )}
      </div>
      <div className="alerta-noticia-card__body">
        <strong className="alerta-noticia-card__titulo">{noticia.titulo}</strong>
        <span className="alerta-noticia-card__meta">
          <span>{noticia.fuente}</span>
          <span aria-hidden="true">·</span>
          <span>{diaHoraDe(noticia.publicadaEn)}</span>
          <ExternalLink size={12} aria-hidden="true" />
        </span>
      </div>
    </a>
  )
}

/**
 * Panel compacto (lateral en escritorio, hoja inferior en móvil) que muestra el detalle de una
 * alerta del NWS, sus instrucciones y noticias climáticas relacionadas.
 */
export function AlertaDetallePanel({ alerta, onCerrar, onVerPronosticoZona }: Props) {
  const reducido = useReducedMotion()
  const panelRef = useRef<HTMLElement>(null)
  const [claveOriginal, setClaveOriginal] = useState<string | null>(null)
  const [intentoNoticias, setIntentoNoticias] = useState(0)
  const [resultadoNoticias, setResultadoNoticias] = useState<{
    clave: string
    estado: Estado<RespuestaNoticias>
  } | null>(null)

  const claveAlerta = alerta ? `${alerta.id ?? alerta.evento}-${alerta.expira}` : null
  const tema = alerta ? temaDeAlerta(alerta) : 'tormentas'
  const clavePeticion = alerta ? `${claveAlerta ?? ''}|${alerta.zona ?? ''}|${tema}|${intentoNoticias}` : null
  const noticiasEstado: Estado<RespuestaNoticias> =
    clavePeticion && resultadoNoticias?.clave === clavePeticion
      ? resultadoNoticias.estado
      : { status: 'loading' }

  useEffect(() => {
    setClaveOriginal(null)
  }, [claveAlerta])

  useEffect(() => {
    if (!alerta) return
    const previo = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.setTimeout(() => panelRef.current?.focus(), 0)

    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', alTecla)
    return () => {
      document.removeEventListener('keydown', alTecla)
      document.body.style.overflow = overflow
      previo?.focus()
    }
  }, [alerta, onCerrar])

  useEffect(() => {
    if (!alerta || !clavePeticion) return
    const ctrl = new AbortController()
    getNoticias({ tema, zona: alerta.zona, limite: 4 }, ctrl.signal)
      .then((data) => setResultadoNoticias({ clave: clavePeticion, estado: { status: 'ready', data } }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setResultadoNoticias({
          clave: clavePeticion,
          estado: {
            status: 'error',
            message: e instanceof Error ? e.message : 'No se pudieron cargar las noticias.',
          },
        })
      })
    return () => ctrl.abort()
  }, [alerta, tema, clavePeticion])

  const detalle = alerta ? detalleDeAlerta(alerta) : null
  const nivel = alerta ? nivelSeveridad(alerta.severidad) : 'general'
  const mostrandoOriginal = claveAlerta !== null && claveOriginal === claveAlerta
  const esFria =
    detalle?.categoria === 'invierno' ||
    detalle?.categoria === 'inundacion' ||
    detalle?.categoria === 'costa'

  const tieneOriginal = Boolean(
    alerta &&
      (alerta.eventoOriginal ||
        alerta.descripcionOriginal ||
        alerta.instruccionOriginal ||
        alerta.titularOriginal),
  )

  const tituloMostrado = alerta
    ? mostrandoOriginal && alerta.eventoOriginal
      ? alerta.eventoOriginal
      : alerta.evento
    : ''

  const descripcionMostrada =
    alerta && detalle
      ? mostrandoOriginal
        ? alerta.descripcionOriginal || alerta.titularOriginal || detalle.descripcion
        : detalle.descripcion
      : ''

  const recomendacionMostrada =
    alerta && detalle
      ? mostrandoOriginal
        ? alerta.instruccionOriginal || detalle.recomendacion
        : detalle.recomendacion
      : ''

  const verTodasLasNoticias = () => {
    onCerrar()
    navegar(`/noticias?tema=${encodeURIComponent(tema)}`)
  }

  return (
    <AnimatePresence>
      {alerta && detalle && (
        <>
          <motion.div
            className="alerta-panel__overlay"
            onClick={onCerrar}
            initial={reducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducido ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            className="alerta-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="alerta-panel-titulo"
            initial={reducido ? false : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducido ? undefined : { opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <div className="alerta-panel__cabecera">
              <div className="alerta-panel__titular-wrap">
                <div className="alerta-modal__badges">
                  <span className={`alerta-sev alerta-sev--${nivel}`}>
                    <IconoSeveridad severidad={alerta.severidad} size={13} />
                    <span>Severidad {alerta.severidad}</span>
                  </span>
                  {detalle.tipoInfo && (
                    <span className="alerta-pill alerta-pill--tipo">{detalle.tipoInfo.corto}</span>
                  )}
                  {alerta.traduccionAutomatica && (
                    <span className="alerta-pill alerta-pill--auto">
                      <Languages size={12} aria-hidden="true" />
                      <span>Traducido automáticamente</span>
                    </span>
                  )}
                </div>
                <h2 id="alerta-panel-titulo" className="alerta-panel__titulo">
                  {tituloMostrado}
                </h2>
              </div>

              <button
                type="button"
                className="alerta-panel__cerrar"
                aria-label="Cerrar panel de detalle"
                onClick={onCerrar}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="alerta-panel__scroll">
              <div className="alerta-panel__meta">
                {alerta.zona && (
                  <p className="alerta-panel__meta-fila">
                    <MapPin size={14} aria-hidden="true" />
                    <span>{alerta.zona}</span>
                  </p>
                )}
                {alerta.expira && (
                  <p className="alerta-panel__meta-fila">
                    <Clock size={14} aria-hidden="true" />
                    <span>
                      Vigente hasta las {horaDe(alerta.expira)} ({diaHoraDe(alerta.expira)})
                      {alerta.zonaHorariaNws ? ` · NWS ${alerta.zonaHorariaNws}` : ''}
                    </span>
                  </p>
                )}
              </div>

              <div className="alerta-panel__acciones">
                {tieneOriginal && (
                  <button
                    type="button"
                    className="alerta-modal__idioma-btn"
                    onClick={() => setClaveOriginal(mostrandoOriginal ? null : claveAlerta)}
                  >
                    <Languages size={14} aria-hidden="true" />
                    <span>{mostrandoOriginal ? 'Ver en español' : 'Ver original en inglés'}</span>
                  </button>
                )}

                {onVerPronosticoZona && (alerta.zona || typeof alerta.latitud === 'number') && (
                  <button
                    type="button"
                    className="alerta-panel__pronostico-btn"
                    onClick={() => onVerPronosticoZona(alerta)}
                  >
                    <MapPin size={14} aria-hidden="true" />
                    <span>Ir a la ubicación</span>
                  </button>
                )}
              </div>

              {alerta.traduccionFallida && (
                <p className="alerta-aviso-traduccion" role="status">
                  <Info size={15} aria-hidden="true" />
                  <span>Falló la traducción automática; puede quedar texto en inglés.</span>
                </p>
              )}

              <div className="alerta-modal__hero">
                <div className="alerta-modal__medallon">
                  <AlertaIlustracion categoria={detalle.categoria} etiqueta={detalle.etiqueta} tamano="modal" />
                </div>
                <div className="alerta-modal__bloque">
                  <h3 className="alerta-modal__ceja">
                    <Info size={14} aria-hidden="true" />
                    <span>Qué significa</span>
                  </h3>
                  <p>{detalle.significado}</p>
                </div>
              </div>

              <div
                className={`alerta-modal__bloque alerta-modal__prevencion${
                  esFria ? ' alerta-modal__prevencion--frio' : ''
                }`}
              >
                <h3 className="alerta-modal__ceja alerta-modal__ceja--accion">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Qué hacer · Cómo evitar el problema</span>
                </h3>
                <p>{recomendacionMostrada}</p>
              </div>

              <div className="alerta-modal__bloque alerta-modal__oficial">
                <h3 className="alerta-modal__ceja">
                  <FileText size={14} aria-hidden="true" />
                  <span>Descripción oficial · Qué está ocurriendo</span>
                </h3>
                <CuerpoOficial texto={descripcionMostrada} />
              </div>

              <section className="alerta-panel__noticias" aria-labelledby="alerta-noticias-titulo">
                <div className="alerta-panel__noticias-head">
                  <h3 id="alerta-noticias-titulo" className="alerta-modal__ceja">
                    <Newspaper size={14} aria-hidden="true" />
                    <span>Noticias relacionadas · {etiquetaTema(tema)}</span>
                  </h3>
                </div>

                {noticiasEstado.status === 'loading' && (
                  <p className="alerta-panel__noticias-estado">Buscando noticias relacionadas…</p>
                )}

                {(noticiasEstado.status === 'error' ||
                  (noticiasEstado.status === 'ready' && noticiasEstado.data.estado === 'no_disponible')) && (
                  <div className="alerta-panel__noticias-error" role="alert">
                    <WifiOff size={16} aria-hidden="true" />
                    <span>No se pudieron consultar noticias relacionadas.</span>
                    <button
                      type="button"
                      className="btn btn--outline alerta-panel__retry-btn"
                      onClick={() => setIntentoNoticias((n) => n + 1)}
                    >
                      Reintentar
                    </button>
                  </div>
                )}

                {noticiasEstado.status === 'ready' && noticiasEstado.data.estado !== 'no_disponible' && (
                  <>
                    {noticiasEstado.data.estado === 'cache_respaldo' && (
                      <p className="alerta-panel__cache-aviso" role="status">
                        Mostrando última copia guardada de noticias.
                      </p>
                    )}

                    {noticiasEstado.data.noticias.length === 0 ? (
                      <p className="alerta-panel__noticias-estado">
                        No hay noticias recientes para este tema en este momento.
                      </p>
                    ) : (
                      <div className="alerta-noticias-lista">
                        {noticiasEstado.data.noticias.map((n) => (
                          <TarjetaNoticiaRelacionada key={n.id} noticia={n} alerta={alerta} />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>

            <div className="alerta-panel__pie">
              <button
                type="button"
                className="btn btn--primary alerta-panel__todas-btn"
                onClick={verTodasLasNoticias}
              >
                <span>Ver todas las noticias</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
