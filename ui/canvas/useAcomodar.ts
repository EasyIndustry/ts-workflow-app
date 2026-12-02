import { useNodesInitialized, useReactFlow, type Node } from '@xyflow/react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { acomodar, type Puerto, type Rol, type UbicacionDeEntradas } from './acomodo'
import { useOrientacion } from './orientacion'

/** Cómo acomoda el lienzo: dónde van las entradas y cómo saber el papel de cada nodo. */
export interface AjustesDeAcomodo {
  /** Por defecto, `primera-capa`. */
  entradas?: UbicacionDeEntradas
  /** El papel de un nodo (inicio, entrada, lateral, fin). Sin esta función, se deduce de sus puntos de conexión. */
  rolDeNodo?: (nodo: Node) => Rol | undefined
}

export const ContextoAcomodo = createContext<AjustesDeAcomodo>({})

const idDePuerto = (nodo: string, tipo: 'source' | 'target', punto?: string | null) => `${nodo}/${tipo}/${punto ?? ''}`

/**
 * Acomodar los nodos del lienzo según sus flechas, sus puntos de conexión, la orientación y los ajustes de acomodo. Va adentro del
 * lienzo. Devuelve la función que acomoda y si está trabajando.
 */
export function useAcomodar(): [() => Promise<void>, boolean] {
  const { getNodes, getEdges, getInternalNode, setNodes, fitView } = useReactFlow()
  const orientacion = useOrientacion()
  const { entradas, rolDeNodo } = useContext(ContextoAcomodo)
  const [ocupado, setOcupado] = useState(false)

  async function acomodarAhora() {
    setOcupado(true)
    try {
      const primero: Record<string, string> = {}
      const cajas = getNodes().map((n) => {
        const puntos = getInternalNode(n.id)?.internals.handleBounds
        const puertos: Puerto[] = (['source', 'target'] as const).flatMap((tipo) =>
          (puntos?.[tipo] ?? []).map((p) => {
            const id = idDePuerto(n.id, tipo, p.id)
            primero[`${n.id}/${tipo}`] ??= id
            return { id, x: p.x, y: p.y, ancho: p.width, alto: p.height, tipo: tipo === 'source' ? ('salida' as const) : ('entrada' as const) }
          }),
        )
        return { id: n.id, ancho: n.measured?.width ?? n.width ?? 150, alto: n.measured?.height ?? n.height ?? 40, puertos, rol: rolDeNodo?.(n) }
      })
      // Una flecha sin punto declarado usa el primero del nodo.
      const flechas = getEdges().map((e) => ({
        id: e.id,
        desde: e.source,
        hacia: e.target,
        puertoDesde: e.sourceHandle ? idDePuerto(e.source, 'source', e.sourceHandle) : primero[`${e.source}/source`],
        puertoHacia: e.targetHandle ? idDePuerto(e.target, 'target', e.targetHandle) : primero[`${e.target}/target`],
      }))
      const posiciones = await acomodar(cajas, flechas, orientacion, { entradas })
      setNodes((nodos) => nodos.map((n) => ({ ...n, position: posiciones[n.id] ?? n.position })))
      requestAnimationFrame(() => void fitView({ duration: 200 }))
    } finally {
      setOcupado(false)
    }
  }

  return [acomodarAhora, ocupado]
}

/**
 * Acomoda los nodos apenas el lienzo los midió, y otra vez si cambian la orientación o los ajustes. Sirve para mostrar un flujo que
 * llega sin posiciones (o para comparar acomodos). Va adentro del lienzo y no dibuja nada.
 */
export function AcomodarAlAbrir() {
  const [acomodarAhora] = useAcomodar()
  const medidos = useNodesInitialized()
  const orientacion = useOrientacion()
  const { entradas } = useContext(ContextoAcomodo)
  const hecho = useRef('')
  useEffect(() => {
    const clave = `${orientacion}-${entradas}`
    if (!medidos || hecho.current === clave) return
    hecho.current = clave
    // Un cuadro después, para que los nodos ya tengan sus puntos de conexión medidos.
    requestAnimationFrame(() => void acomodarAhora())
  })
  return null
}

/**
 * Acomoda cada vez que cambia `clave` (no al principio). Sirve para que algo de afuera del lienzo, como el panel del agente, pida
 * acomodar. Espera a que los nodos nuevos estén medidos. Va adentro del lienzo y no dibuja nada.
 */
export function AcomodarCuando({ clave }: { clave: number }) {
  const [acomodarAhora] = useAcomodar()
  const medidos = useNodesInitialized()
  const hecho = useRef(clave)
  useEffect(() => {
    if (hecho.current === clave || !medidos) return
    hecho.current = clave
    requestAnimationFrame(() => void acomodarAhora())
  })
  return null
}
