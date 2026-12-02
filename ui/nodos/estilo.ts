import { createContext, useContext } from 'react'
import type { FormaDeVuelta } from './vueltas'

/**
 * Cómo se dibuja una decisión:
 * - `peine`: el rombo, y de cada salida un tramo recto con su texto a lo largo, que termina en el punto de conexión. El rombo
 *   crece con la cantidad de ramas.
 * - `tarjeta`: una tarjeta con la pregunta y una fila por rama, como una tabla. Es la más compacta con muchas ramas.
 * - `rombo`: el rombo de tamaño fijo, con los textos al costado de cada punto. Alcanza para dos o tres ramas.
 */
export type EstiloDeDecision = 'peine' | 'tarjeta' | 'rombo'

export const ContextoEstiloDeDecision = createContext<EstiloDeDecision>('peine')

export const useEstiloDeDecision = () => useContext(ContextoEstiloDeDecision)

/**
 * Cómo se dibujan la espera y la interrupción:
 * - `circulo`: el círculo de borde doble suelto, con el nombre al lado y un tramo recto por salida.
 * - `punto`: una tarjeta con el nombre en la franja de arriba y el círculo adentro; todas las salidas parten de un mismo punto en
 *   el borde, y cada flecha lleva el nombre de su evento.
 * - `filas`: la misma tarjeta, con una fila por evento al lado del círculo, cada una con su punto en el borde.
 * - `franja`: la tarjeta compacta: el círculo chico en la franja, junto al nombre, y una fila por evento debajo.
 */
export type EstiloDeEspera = 'circulo' | 'punto' | 'filas' | 'franja'

export const ContextoEstiloDeEspera = createContext<EstiloDeEspera>('franja')

export const useEstiloDeEspera = () => useContext(ContextoEstiloDeEspera)

export type { FormaDeVuelta } from './vueltas'

/** Cómo se dibuja una flecha que vuelve hacia atrás (ver `FormaDeVuelta`). */
export const ContextoFormaDeVuelta = createContext<FormaDeVuelta>('rodeo')

export const useFormaDeVuelta = () => useContext(ContextoFormaDeVuelta)
