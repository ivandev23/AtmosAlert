import frioAbrigado from '../../../assets/frio-abrigado.jpg'

/** Foto pulida con corte diagonal para días fríos en los que sí se puede salir abrigado. */
export function PersonaAbrigada({ titulo }: { titulo: string }) {
  return (
    <span className="ilu__diagonal">
      <img className="ilu__foto" src={frioAbrigado} alt={titulo} />
    </span>
  )
}
