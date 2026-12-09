import { Info } from 'lucide-react'

export function Footer() {
  return (
    <footer className="footer">
      <p className="footer__sources">
        Fuentes:{' '}
        <a href="https://www.weather.gov/" target="_blank" rel="noreferrer">NWS (alertas)</a>
        {' · '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo (clima)</a>
      </p>
      <p className="footer__disclaimer">
        <Info size={16} aria-hidden="true" /> App informativa: no reemplaza las alertas oficiales.
      </p>
    </footer>
  )
}
