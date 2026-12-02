import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { ReactElement, ReactNode } from 'react'
import { salidasDe, type DatosEvento } from '../../modelo/nodos.js'
import { useOrientacion } from '../canvas/orientacion'
import { useEstiloDeEspera, type EstiloDeEspera } from './estilo'
import { NodoBase, PuntoDeSalida, useRemedirPuntos } from './NodoBase'

/**
 * Un evento: algo que pasa afuera del flujo y que el flujo atrapa. Tres variantes:
 * - `inicio`: lo que arranca el flujo. Es el óvalo de «terminador», sin entrada.
 * - `fin`: donde termina. El mismo óvalo, sin salida. En un subflujo, su nombre es el resultado con el que sale. Si es un
 *   `rechazo` (borde rojo), no termina el flujo: la acción no se permite, y su nombre es el motivo.
 * - `espera`: el flujo se detiene acá hasta que pase uno de los `eventos` que escucha, y sale por el primero que ocurra. Es el
 *   único nodo donde el flujo queda parado. Se reconoce por el círculo de borde doble, como el evento intermedio de BPMN.
 * - `interrupcion`: un evento que puede llegar en cualquier momento, esté donde esté el flujo, y lo desvía. No crea una instancia
 *   nueva: actúa sobre la que está corriendo. Equivale a sumarle esa salida a todas las esperas, menos las de `excepto`. Es el
 *   mismo círculo de borde doble, sin entrada. Si es `lateral` (no desvía el flujo), el borde es punteado.
 *
 * Cómo se dibujan la espera y la interrupción lo elige cada persona (`EstiloDeEspera`).
 */
export type NodoEvento = Node<DatosEvento, 'evento'>

const UNA_SALIDA: readonly { id: string; nombre?: string; unica?: boolean }[] = [{ id: 'salida', unica: true }]
const SIN_SALIDAS: readonly { id: string; nombre?: string }[] = []

interface Dibujo {
  nombre: string
  tipo: string
  eventos: readonly { id: string; nombre?: string }[]
  entrada: boolean
  lateral: boolean
  horizontal: boolean
}

const circulo = (lateral: boolean, chico = false) => <div className={`wf-espera-circulo${lateral ? ' wf-espera-lateral' : ''}${chico ? ' wf-espera-circulo-chico' : ''}`} aria-hidden="true" />

/**
 * El círculo suelto. La caja del nodo abarca el círculo, el nombre y las salidas: es un rectángulo translúcido que desenfoca lo
 * que tiene detrás, para que las flechas que pasan por atrás no tapen el texto. Cada salida con nombre tiene su tramo recto, con
 * el texto encima, y el punto de conexión al final.
 */
function Circulo({ nombre, eventos, entrada, lateral, horizontal }: Dibujo) {
  const lado = horizontal ? Position.Right : Position.Bottom
  const conTramos = eventos.some((e) => e.nombre)
  return (
    <div className={`wf-espera ${horizontal ? 'wf-nodo-horizontal' : 'wf-nodo-vertical'}`}>
      <div className="wf-espera-nombre">{nombre}</div>
      <div className="wf-espera-cuerpo">
        <div className={lateral ? 'wf-espera-circulo wf-espera-lateral' : 'wf-espera-circulo'}>
          {entrada && <Handle type="target" position={horizontal ? Position.Left : Position.Top} />}
          {!conTramos && eventos.map((s) => <PuntoDeSalida key={s.id} salida={{ ...s, unica: true }} lado={lado} />)}
        </div>
        {conTramos && (
          <div className="wf-espera-tramos wf-dientes">
            {eventos.map((s) => (
              <span key={s.id} className="wf-peine-diente">
                <b>{s.nombre}</b>
                <PuntoDeSalida salida={{ ...s, unica: true }} lado={lado} />
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** La tarjeta común de las tres variantes rectangulares: la franja de arriba y el cuerpo, sin transparencia. */
function Tarjeta({ franja, cuerpo, entrada, lateral, horizontal, clase, puntos }: { franja: ReactNode; cuerpo: ReactNode; entrada: boolean; lateral: boolean; horizontal: boolean; clase: string; puntos?: ReactNode }) {
  // Sin cuerpo, la franja es toda la tarjeta: lleva las cuatro esquinas redondeadas.
  const soloFranja = cuerpo === null || cuerpo === undefined
  return (
    <div className={`wf-nodo wf-espera-tarjeta ${clase} ${horizontal ? 'wf-nodo-horizontal' : 'wf-nodo-vertical'}${lateral ? ' wf-espera-tarjeta-lateral' : ''}${soloFranja ? ' wf-espera-solo-franja' : ''}`}>
      {entrada && <Handle type="target" position={horizontal ? Position.Left : Position.Top} />}
      <div className="wf-nodo-tipo wf-espera-franja">{franja}</div>
      {!soloFranja && <div className="wf-nodo-cuerpo wf-espera-tarjeta-cuerpo">{cuerpo}</div>}
      {puntos}
    </div>
  )
}

/**
 * La tarjeta del dibujo a mano: el nombre en la franja, el círculo adentro y un solo punto en el borde, del que salen todas las
 * flechas. Cada flecha lleva el nombre de su evento (lo dibuja la flecha); adentro de la tarjeta quedan listados, para leerlos sin
 * seguir las flechas.
 */
function Punto({ nombre, tipo, eventos, entrada, lateral, horizontal }: Dibujo) {
  const lado = horizontal ? Position.Right : Position.Bottom
  const conNombre = eventos.filter((e) => e.nombre)
  return (
    <Tarjeta
      clase="wf-espera-punto"
      entrada={entrada}
      lateral={lateral}
      horizontal={horizontal}
      franja={<span title={tipo}>{nombre}</span>}
      cuerpo={
        <>
          {circulo(lateral)}
          {conNombre.length > 0 && (
            <ul className="wf-espera-lista">
              {conNombre.map((e) => (
                <li key={e.id}>{e.nombre}</li>
              ))}
            </ul>
          )}
        </>
      }
      // Todos los puntos en el mismo lugar: en el medio del borde de salida.
      puntos={eventos.map((s) => <PuntoDeSalida key={s.id} salida={{ ...s, unica: true }} lado={lado} />)}
    />
  )
}

/** Las filas de los eventos, cada una con su punto en el borde derecho de la tarjeta. */
function Filas({ eventos }: { eventos: readonly { id: string; nombre?: string }[] }) {
  return (
    <div className="wf-decision-filas wf-espera-filas">
      {eventos.map((s) => (
        <span key={s.id}>
          {s.nombre}
          <PuntoDeSalida salida={{ ...s, unica: true }} lado={Position.Right} />
        </span>
      ))}
    </div>
  )
}

/** La tarjeta con el nombre en la franja, el círculo a la izquierda y una fila por evento a su derecha. */
function ConFilas({ nombre, tipo, eventos, entrada, lateral, horizontal }: Dibujo) {
  const conNombre = eventos.some((e) => e.nombre)
  return (
    <Tarjeta
      clase="wf-espera-con-filas"
      entrada={entrada}
      lateral={lateral}
      horizontal={horizontal}
      franja={<span title={tipo}>{nombre}</span>}
      cuerpo={
        <>
          {circulo(lateral)}
          {conNombre && <Filas eventos={eventos} />}
        </>
      }
      puntos={!conNombre && eventos.map((s) => <PuntoDeSalida key={s.id} salida={{ ...s, unica: true }} lado={horizontal ? Position.Right : Position.Bottom} />)}
    />
  )
}

/** La tarjeta compacta: el círculo chico en la franja, junto al nombre, y debajo una fila por evento. */
function Franja({ nombre, tipo, eventos, entrada, lateral, horizontal }: Dibujo) {
  const conNombre = eventos.some((e) => e.nombre)
  return (
    <Tarjeta
      clase="wf-espera-franja-compacta"
      entrada={entrada}
      lateral={lateral}
      horizontal={horizontal}
      franja={
        <>
          {circulo(lateral, true)}
          <span className="wf-espera-franja-nombre">
            <small>{tipo}</small>
            {nombre}
          </span>
        </>
      }
      cuerpo={conNombre ? <Filas eventos={eventos} /> : null}
      puntos={!conNombre && eventos.map((s) => <PuntoDeSalida key={s.id} salida={{ ...s, unica: true }} lado={horizontal ? Position.Right : Position.Bottom} />)}
    />
  )
}

const DIBUJOS: Record<EstiloDeEspera, (d: Dibujo) => ReactElement> = { circulo: Circulo, punto: Punto, filas: ConFilas, franja: Franja }

export function Evento(props: NodeProps<NodoEvento>) {
  const { data } = props
  const horizontal = useOrientacion() === 'horizontal'
  const estilo = useEstiloDeEspera()
  const espera = data.variante === 'espera'
  const eventos = espera ? salidasDe({ id: props.id, type: 'evento', position: { x: 0, y: 0 }, data }) : UNA_SALIDA
  useRemedirPuntos(`${estilo}-${horizontal}-${data.variante}-${eventos.map((e) => e.nombre ?? '').join('|')}`)
  if (espera || data.variante === 'interrupcion') {
    const Dibujo = DIBUJOS[estilo]
    return <Dibujo nombre={data.nombre} tipo={espera ? 'Espera' : 'Interrupción'} eventos={eventos} entrada={espera} lateral={!espera && data.lateral === true} horizontal={horizontal} />
  }
  const inicio = data.variante === 'inicio'
  const rechazo = !inicio && data.rechazo === true
  return <NodoBase clase={rechazo ? 'wf-nodo-terminal wf-nodo-rechazo' : 'wf-nodo-terminal'} tipo={inicio ? 'Inicio' : rechazo ? 'Rechazo' : 'Fin'} nombre={data.nombre} entrada={!inicio} salidas={inicio ? UNA_SALIDA : SIN_SALIDAS} />
}
