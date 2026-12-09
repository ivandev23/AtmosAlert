import { useEffect, useState } from 'react'
import { getHealth } from './services/api'

export default function App() {
  const [estado, setEstado] = useState('Conectando con la API...')

  useEffect(() => {
    getHealth()
      .then(() => setEstado('API conectada'))
      .catch(() => setEstado('No se pudo conectar con la API'))
  }, [])

  return (
    <main>
      <h1>AtmosAlert</h1>
      <p>{estado}</p>
      <small>App informativa: no reemplaza las alertas oficiales.</small>
    </main>
  )
}
