import { useCallback, useState } from 'react'
import { CalendarCheck, ChartLine, Cloud, House, UserRound } from 'lucide-react'
import { irASeccion, navegar } from '../../lib/router'
import { AccountDrawer } from './AccountDrawer'

const enlaces = [
  { hash: '#inicio', label: 'Inicio', icon: House },
  { hash: '#grafica', label: 'Pronóstico', icon: ChartLine },
  { hash: '#mejor-dia', label: 'Mejor día', icon: CalendarCheck },
]

const ir = (e: React.MouseEvent, hash: string) => {
  e.preventDefault()
  irASeccion(hash)
}

export function Navbar() {
  const [cuenta, setCuenta] = useState(false)
  const cerrar = useCallback(() => setCuenta(false), [])

  return (
    <>
      <header className="navbar">
        <div className="navbar__inner">
          <a
            href="/"
            className="logo"
            aria-label="AtmosAlert, ir al inicio"
            onClick={(e) => {
              e.preventDefault()
              if (window.location.pathname === '/') irASeccion('#inicio')
              else navegar('/')
            }}
          >
            <span className="logo__mark" aria-hidden="true"><Cloud size={20} /></span>
            <span className="logo__text">AtmosAlert</span>
          </a>

          <nav aria-label="Principal" className="navbar__links">
            <ul>
              {enlaces.map(({ hash, label }) => (
                <li key={hash}>
                  <a href={`/${hash}`} className="navlink" onClick={(e) => ir(e, hash)}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <button
            type="button"
            className="profile-btn"
            aria-label="Abrir menú de cuenta"
            aria-haspopup="dialog"
            aria-expanded={cuenta}
            onClick={() => setCuenta(true)}
          >
            <UserRound size={22} aria-hidden="true" />
          </button>
        </div>
      </header>

      <nav className="bottomnav" aria-label="Navegación inferior">
        <ul>
          {enlaces.map(({ hash, label, icon: Icon }) => (
            <li key={hash}>
              <a href={`/${hash}`} className="bottomnav__link" onClick={(e) => ir(e, hash)}>
                <Icon size={22} aria-hidden="true" />
                <span>{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <AccountDrawer abierto={cuenta} onClose={cerrar} />
    </>
  )
}
