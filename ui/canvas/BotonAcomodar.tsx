import { useAcomodar } from './useAcomodar'

/** El botón que acomoda solos los nodos del lienzo, según sus flechas, sus puntos de conexión y la orientación. Va adentro del lienzo. */
export function BotonAcomodar() {
  const [acomodarAhora, ocupado] = useAcomodar()
  return (
    <button type="button" onClick={() => void acomodarAhora()} disabled={ocupado}>
      Acomodar
    </button>
  )
}
