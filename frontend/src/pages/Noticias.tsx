import { useEffect, useState } from 'react'
import { ExternalLink, Filter, Newspaper, RotateCcw, WifiOff, X } from 'lucide-react'
import type { NoticiaClima, RespuestaNoticias, Ubicacion } from '../types'
import { useAlertas, useAlertasDestacadas } from '../hooks/useDatos'
import { useTema } from '../hooks/useTema'
import { SelectorTema } from '../components/tema/SelectorTema'
import { SelectorOpciones } from '../components/ui/SelectorOpciones'
import { useAuth } from '../hooks/useAuth'
import { TEMAS_NOTICIAS, etiquetaTema } from '../lib/alertasLeidas'
import { CIUDADES, guardarUbicacionPendiente } from '../lib/cities'
import { diaHoraDe } from '../lib/format'
import { navegar } from '../lib/router'
import { getNoticias } from '../services/api'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { AlertaIlustracion } from '../components/alerts/AlertaIlustracion'
import { AlertaIlustracionPorTema } from './noticiasHelpers'
import './noticias.css'

const LIMITE_PAGINA = 12

function temaInicialDeUrl(): string {
  const params = new URLSearchParams(window.location.search)
  return params.get('tema')?.trim() ?? ''
}

function TarjetaNoticia({ noticia }: { noticia: NoticiaClima }) {
  const [imgFallida, setImgFallida] = useState(false)
  const categoriaFallback = AlertaIlustracionPorTema(noticia.tema)

  return (
    <article className="noticia-card card">
      <div className="noticia-card__media">
        {noticia.imagenUrl && !imgFallida ? (
          <img
            src={noticia.imagenUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImgFallida(true)}
          />
        ) : (
          <AlertaIlustracion
            categoria={categoriaFallback}
            etiqueta={etiquetaTema(noticia.tema)}
            className="noticia-card__svg"
            tamano="card"
            prefijoAlt="Ilustración climática"
          />
        )}
        <span className="noticia-card__tema">{etiquetaTema(noticia.tema)}</span>
      </div>

      <div className="noticia-card__body">
        <div className="noticia-card__meta">
          <strong className="noticia-card__fuente">{noticia.fuente}</strong>
          <span aria-hidden="true">·</span>
          <time dateTime={noticia.publicadaEn}>{diaHoraDe(noticia.publicadaEn)}</time>
        </div>

        <h2 className="noticia-card__titulo">{noticia.titulo}</h2>
        {noticia.descripcion && <p className="noticia-card__desc">{noticia.descripcion}</p>}

        <a
          href={noticia.enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="noticia-card__link"
          aria-label={`Leer en ${noticia.fuente}: ${noticia.titulo}`}
        >
          <span>Leer en {noticia.fuente}</span>
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </article>
  )
}

export default function Noticias() {
  const apariencia = useTema()
  const { autenticada } = useAuth()
  const [ubicacion, setUbicacion] = useState<Ubicacion>(CIUDADES[0])
  const [tema, setTema] = useState<string>(temaInicialDeUrl)
  const [fuente, setFuente] = useState<string>('')
  const [pagina, setPagina] = useState<number>(1)
  const [intento, setIntento] = useState<number>(0)

  const [claveCompleta, setClaveCompleta] = useState<string | null>(null)
  const [errorEstado, setErrorEstado] = useState<{ clave: string; mensaje: string } | null>(null)
  const [respuesta, setRespuesta] = useState<RespuestaNoticias | null>(null)
  const [acumuladas, setAcumuladas] = useState<NoticiaClima[]>([])

  const claveConsulta = `${tema}|${fuente}|${pagina}|${intento}`
  const error = errorEstado?.clave === claveConsulta ? errorEstado.mensaje : null
  const cargando = claveCompleta !== claveConsulta && error === null

  const alertas = useAlertas(ubicacion)
  const alertasGlobales = useAlertasDestacadas(12)

  // Sincroniza cambios si el usuario abre otra alerta y vuelve a /noticias?tema=...
  useEffect(() => {
    const alCambiarRuta = () => {
      const nuevoTema = temaInicialDeUrl()
      setTema(nuevoTema)
      setPagina(1)
    }
    window.addEventListener('atmos:navegar', alCambiarRuta)
    window.addEventListener('popstate', alCambiarRuta)
    return () => {
      window.removeEventListener('atmos:navegar', alCambiarRuta)
      window.removeEventListener('popstate', alCambiarRuta)
    }
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()

    getNoticias({ tema, fuente, pagina, limite: LIMITE_PAGINA }, ctrl.signal)
      .then((res) => {
        setErrorEstado(null)
        setRespuesta(res)
        setAcumuladas((prev) => {
          if (pagina === 1) return res.noticias
          const vistos = new Set(prev.map((n) => n.id))
          const nuevas = res.noticias.filter((n) => !vistos.has(n.id))
          return [...prev, ...nuevas]
        })
        setClaveCompleta(claveConsulta)
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setErrorEstado({
          clave: claveConsulta,
          mensaje: e instanceof Error ? e.message : 'No se pudieron consultar las noticias.',
        })
      })

    return () => ctrl.abort()
  }, [tema, fuente, pagina, claveConsulta])

  const cambiarTema = (nuevoTema: string) => {
    setTema(nuevoTema)
    setPagina(1)
    const destino = nuevoTema ? `/noticias?tema=${encodeURIComponent(nuevoTema)}` : '/noticias'
    navegar(destino, { reemplazar: true })
  }

  const cambiarFuente = (nuevaFuente: string) => {
    setFuente(nuevaFuente)
    setPagina(1)
  }

  const hayMas = respuesta !== null && acumuladas.length < respuesta.total
  const fuentes = respuesta?.fuentesDisponibles ?? []
  const noDisponible = Boolean(error) || respuesta?.estado === 'no_disponible'

  return (
    <div className="noticias-page">
      <Navbar
        selectorTema={<SelectorTema {...apariencia} />}
        ubicacion={ubicacion}
        onSelectUbicacion={(u) => {
          setUbicacion(u)
          guardarUbicacionPendiente(u)
          navegar(autenticada ? '/app' : '/')
        }}
        alertas={alertas.estado}
        onReintentarAlertas={alertas.reintentar}
        alertasGlobales={alertasGlobales.estado}
        onReintentarAlertasGlobales={alertasGlobales.reintentar}
        vistaActual="noticias"
      />

      <main className="noticias-main container">
        <header className="noticias-head">
          <div>
            <p className="noticias-head__ceja">
              <Newspaper size={15} aria-hidden="true" />
              <span>Actualidad meteorológica</span>
            </p>
            <h1 className="noticias-head__titulo">Noticias del clima</h1>
            <p className="noticias-head__sub">
              Cobertura climática reunida desde múltiples fuentes, sin duplicados y ordenada de la más reciente a la anterior.
            </p>
          </div>
        </header>

        <section className="noticias-filtros card" aria-label="Filtros de noticias">
          <div className="noticias-temas" role="group" aria-label="Filtrar por tema">
            <button
              type="button"
              className={`noticias-tema-btn${tema === '' ? ' noticias-tema-btn--activo' : ''}`}
              aria-pressed={tema === ''}
              onClick={() => cambiarTema('')}
            >
              Todos
            </button>
            {TEMAS_NOTICIAS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`noticias-tema-btn${tema === t.id ? ' noticias-tema-btn--activo' : ''}`}
                aria-pressed={tema === t.id}
                onClick={() => cambiarTema(tema === t.id ? '' : t.id)}
              >
                {t.etiqueta}
              </button>
            ))}
          </div>

          <div className="noticias-filtros__fila">
            <div className="noticias-fuente-label">
              <Filter size={15} aria-hidden="true" />
              <span>Fuente</span>
              <SelectorOpciones
                etiqueta="Filtrar por fuente"
                valor={fuente}
                elegir={cambiarFuente}
                opciones={[
                  { valor: '', nombre: 'Todas las fuentes' },
                  ...fuentes.map(nombre => ({ valor: nombre, nombre })),
                ]}
              />
            </div>

            {tema !== '' && (
              <button
                type="button"
                className="noticias-filtro-activo"
                aria-label={`Quitar filtro ${etiquetaTema(tema)}`}
                onClick={() => cambiarTema('')}
              >
                <span>Tema: {etiquetaTema(tema)}</span>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {respuesta?.estado === 'cache_respaldo' && (
          <div className="banner banner--info noticias-aviso" role="status">
            <p className="banner__text">
              Las fuentes externas tuvieron un fallo temporal; se muestra la última copia guardada en caché.
            </p>
          </div>
        )}

        {noDisponible && acumuladas.length === 0 && !cargando && (
          <section className="banner banner--error noticias-aviso" role="alert">
            <WifiOff size={22} aria-hidden="true" />
            <div className="banner__body">
              <h2 className="banner__title">No se pudieron consultar las noticias</h2>
              <p className="banner__text">
                {error || 'Las fuentes de noticias no respondieron en este momento.'}
              </p>
            </div>
            <button type="button" className="btn btn--outline" onClick={() => setIntento((n) => n + 1)}>
              <RotateCcw size={15} aria-hidden="true" /> Reintentar
            </button>
          </section>
        )}

        {!noDisponible && !cargando && acumuladas.length === 0 && (
          <section className="banner banner--info noticias-aviso" role="status">
            <Newspaper size={22} aria-hidden="true" />
            <div className="banner__body">
              <h2 className="banner__title">No hay noticias para estos filtros</h2>
              <p className="banner__text">
                Prueba quitando el filtro de tema o eligiendo todas las fuentes.
              </p>
            </div>
          </section>
        )}

        {cargando && acumuladas.length === 0 && (
          <p className="noticias-cargando" role="status">Cargando noticias del clima…</p>
        )}

        {acumuladas.length > 0 && (
          <section className="noticias-grid" aria-label="Listado de noticias">
            {acumuladas.map((n) => (
              <TarjetaNoticia key={n.id} noticia={n} />
            ))}
          </section>
        )}

        {hayMas && (
          <div className="noticias-paginacion">
            <button
              type="button"
              className="btn btn--primary"
              disabled={cargando}
              onClick={() => setPagina((p) => p + 1)}
            >
              {cargando ? 'Cargando…' : 'Cargar más noticias'}
            </button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
