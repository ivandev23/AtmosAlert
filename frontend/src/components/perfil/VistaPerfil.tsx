import { FormularioPerfil } from './FormularioPerfil'
import { GestorFoto } from './GestorFoto'
import './perfil.css'

export function VistaPerfil() {
  return (
    <div className="perfil">
      <GestorFoto />
      <FormularioPerfil />
    </div>
  )
}
