/** Da formato legible por ítems cuando la descripción oficial del NWS incluye viñetas. */
export function CuerpoOficial({ texto }: { texto: string }) {
  const bloques = texto
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  if (bloques.length === 0) return null

  return (
    <div className="alerta-modal__oficial-lista">
      {bloques.map((bloque, idx) => {
        const coincidencia = /^•\s*([^:\n]{2,36}):\s*(.+)$/s.exec(bloque)
        if (coincidencia) {
          return (
            <div key={idx} className="alerta-modal__oficial-item">
              <span className="alerta-modal__oficial-etiqueta">{coincidencia[1]}</span>
              <p className="alerta-modal__oficial-texto">{coincidencia[2].trim()}</p>
            </div>
          )
        }
        return (
          <p key={idx} className="alerta-modal__oficial-texto">
            {bloque}
          </p>
        )
      })}
    </div>
  )
}
