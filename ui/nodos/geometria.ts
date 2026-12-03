/** Un punto sobre el contorno de un nodo, en porcentaje de su caja. `antes` dice si cae en la primera mitad, para ubicar su rótulo. */
export interface PuntoDeContorno {
  x: number
  y: number
  antes: boolean
}

function repartir(indice: number, total: number, horizontal: boolean, avance: (t: number) => number, traves: (t: number) => number): PuntoDeContorno {
  const t = (indice + 0.5) / total
  return horizontal ? { x: avance(t), y: traves(t), antes: t < 0.5 } : { x: traves(t), y: avance(t), antes: t < 0.5 }
}

/**
 * Dónde va cada salida sobre un rombo. La entrada ocupa una punta y las salidas se reparten sobre los dos lados opuestos: los de
 * abajo en vertical, los de la derecha en horizontal. Con una sola salida, cae en la punta de enfrente.
 */
export function puntoEnRombo(indice: number, total: number, horizontal: boolean): PuntoDeContorno {
  return repartir(indice, total, horizontal, (t) => 50 + (0.5 - Math.abs(t - 0.5)) * 100, (t) => t * 100)
}

/** Lo mismo sobre un círculo: las salidas se reparten sobre la media circunferencia opuesta a la entrada. */
export function puntoEnCirculo(indice: number, total: number, horizontal: boolean): PuntoDeContorno {
  return repartir(indice, total, horizontal, (t) => 50 + 50 * Math.sin(Math.PI * t), (t) => 50 - 50 * Math.cos(Math.PI * t))
}

/** Lo que mide un rombo y cuántas líneas de texto entran adentro. */
export interface MedidaDeRombo {
  ancho: number
  alto: number
  lineas: number
}

const ANCHO_LETRA = 7
const ALTO_LINEA = 16
const CRECIMIENTO_MAXIMO = 2

/**
 * Cuánto tiene que medir un rombo para que su pregunta entre adentro. El texto va en el rectángulo inscripto, que mide la mitad de
 * ancho y la mitad de alto: si no alcanza, el rombo crece parejo desde `ancho` × `alto`, hasta el doble. Lo que no entre ni así,
 * se corta con «…» (`lineas` dice cuántas entran).
 */
export function medidaDeRombo(texto: string, ancho: number, alto: number): MedidaDeRombo {
  // Con un poco de holgura: las palabras no cortan justo en el borde.
  const superficie = texto.length * ANCHO_LETRA * ALTO_LINEA * 1.35
  const palabraMasLarga = Math.max(0, ...texto.split(/\s+/).map((p) => p.length)) * ANCHO_LETRA
  const escala = Math.min(CRECIMIENTO_MAXIMO, Math.max(1, Math.sqrt((4 * superficie) / (ancho * alto)), (2 * palabraMasLarga) / ancho))
  const a = Math.round(ancho * escala)
  const h = Math.round(alto * escala)
  return { ancho: a, alto: h, lineas: Math.max(1, Math.floor((h * 0.5) / ALTO_LINEA)) }
}
