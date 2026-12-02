import { BaseEdge, EdgeLabelRenderer, getBezierPath, Position, useInternalNode, type EdgeProps, type EdgeTypes } from '@xyflow/react'
import type { DatosEvento } from '../../modelo/nodos.js'
import { useOrientacion } from '../canvas/orientacion'
import { useEstiloDeEspera, useFormaDeVuelta } from './estilo'
import { caminoDeVuelta, esVuelta, type Caja } from './vueltas'

/** Un punto de la curva de la flecha, a una fracción `t` del camino, con los mismos puntos de control que usa React Flow. */
function puntoDeLaCurva(t: number, sx: number, sy: number, sp: Position, tx: number, ty: number, tp: Position) {
  const control = (x: number, y: number, lado: Position, ox: number, oy: number) => {
    const horizontal = lado === Position.Left || lado === Position.Right
    const distancia = horizontal ? Math.abs(ox - x) : Math.abs(oy - y)
    const corrimiento = Math.max(distancia * 0.5, 25)
    if (lado === Position.Right) return [x + corrimiento, y]
    if (lado === Position.Left) return [x - corrimiento, y]
    if (lado === Position.Bottom) return [x, y + corrimiento]
    return [x, y - corrimiento]
  }
  const [c1x, c1y] = control(sx, sy, sp, tx, ty) as [number, number]
  const [c2x, c2y] = control(tx, ty, tp, sx, sy) as [number, number]
  const u = 1 - t
  return [u * u * u * sx + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * tx, u * u * u * sy + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ty]
}

/**
 * La flecha de siempre. Se ilumina cuando se selecciona uno de los nodos que une. Cuando la espera se dibuja con un solo punto de salida, la flecha lleva el nombre de su evento a mitad de
 * camino: si no, no se sabría cuál es cuál.
 */
export function Flecha({ id, source, target, selected, sourceHandleId, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, style, interactionWidth }: EdgeProps) {
  const estilo = useEstiloDeEspera()
  const forma = useFormaDeVuelta()
  const horizontal = useOrientacion() === 'horizontal'
  const nodo = useInternalNode(source)
  const destino = useInternalNode(target)
  const caja = (n: typeof nodo): Caja | undefined => (n ? { x: n.internals.positionAbsolute.x, y: n.internals.positionAbsolute.y, ancho: n.measured.width ?? 0, alto: n.measured.height ?? 0 } : undefined)
  // Una flecha que vuelve hacia atrás se dibuja con la forma elegida; las demás, con la curva de fábrica.
  const vuelta = forma !== 'curva' && esVuelta(sourceX, sourceY, targetX, targetY, horizontal) ? caminoDeVuelta(forma, sourceX, sourceY, targetX, targetY, horizontal, caja(nodo), caja(destino)) : undefined
  const [camino] = vuelta ? [vuelta.camino] : getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition })
  // Si está seleccionado alguno de los dos nodos que une (o la flecha misma), la flecha se ilumina con el color de acento.
  const iluminada = Boolean(selected || nodo?.selected || destino?.selected)
  const datos = nodo?.type === 'evento' ? (nodo.data as DatosEvento) : undefined
  const rotulo = estilo === 'punto' && datos?.variante === 'espera' ? datos.eventos?.find((e) => e.id === sourceHandleId)?.nombre : undefined
  const [x, y] = !rotulo ? [0, 0] : vuelta ? vuelta.rotulo : puntoDeLaCurva(0.5, sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition)
  return (
    <>
      <BaseEdge id={id} path={camino} markerEnd={markerEnd} style={iluminada ? { ...style, stroke: 'var(--wf-acento)', strokeWidth: 2 } : style} interactionWidth={interactionWidth} />
      {rotulo && (
        <EdgeLabelRenderer>
          <div className={iluminada ? 'wf-flecha-rotulo wf-flecha-rotulo-iluminado' : 'wf-flecha-rotulo'} style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}>
            {rotulo}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

/** Los tipos de flecha, para pasarle al lienzo en `edgeTypes`: la de fábrica, con el rótulo cuando hace falta. */
export const TIPOS_DE_FLECHA = { default: Flecha } satisfies EdgeTypes
