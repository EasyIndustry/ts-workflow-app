/**
 * Cómo se dibuja una flecha que vuelve hacia atrás (un bucle): la que llega a un nodo que está antes en el sentido del flujo. La
 * curva de fábrica la hace pasar por debajo de los nodos y dar un rulo en cada punta; estas formas buscan otra manera de volver.
 * Pura geometría: recibe puntos y cajas y devuelve el camino SVG y un punto para el rótulo.
 *
 * - `curva`: la de fábrica, sin cambios.
 * - `rodeo`: sale derecho, baja (o sube) por afuera de los dos nodos, vuelve en línea recta y entra derecho por la entrada. Con
 *   esquinas redondeadas.
 * - `arco`: un arco amplio por arriba (o por abajo) de los dos nodos, que entra por la entrada.
 * - `por-arriba`: entra al nodo por arriba (en vertical, por el costado) en lugar de por su entrada: la vuelta se distingue de lo
 *   que llega de frente.
 */
export type FormaDeVuelta = 'curva' | 'rodeo' | 'arco' | 'por-arriba'

export interface Caja {
  x: number
  y: number
  ancho: number
  alto: number
}

export interface Vuelta {
  camino: string
  rotulo: [number, number]
}

/** Si la flecha vuelve hacia atrás: llega a un punto que no está adelante de donde sale. */
export function esVuelta(sx: number, sy: number, tx: number, ty: number, horizontal: boolean): boolean {
  return horizontal ? tx < sx + 10 : ty < sy + 10
}

/** Una línea quebrada con las esquinas redondeadas. */
function quebrada(puntos: readonly [number, number][], radio = 12): string {
  let d = `M ${puntos[0]![0]} ${puntos[0]![1]}`
  for (let i = 1; i < puntos.length - 1; i++) {
    const [ax, ay] = puntos[i - 1]!
    const [bx, by] = puntos[i]!
    const [cx, cy] = puntos[i + 1]!
    const r = Math.min(radio, Math.hypot(bx - ax, by - ay) / 2, Math.hypot(cx - bx, cy - by) / 2)
    const antes = [bx - (Math.sign(bx - ax) * r || 0), by - (Math.sign(by - ay) * r || 0)]
    const despues = [bx + (Math.sign(cx - bx) * r || 0), by + (Math.sign(cy - by) * r || 0)]
    d += ` L ${antes[0]} ${antes[1]} Q ${bx} ${by} ${despues[0]} ${despues[1]}`
  }
  const [ux, uy] = puntos[puntos.length - 1]!
  return `${d} L ${ux} ${uy}`
}

const cubica = (t: number, p0: number, p1: number, p2: number, p3: number) => {
  const u = 1 - t
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
}

const AFUERA = 28

/**
 * Cuánto más afuera pasa una vuelta (en el arco y la entrada por arriba) según lo lejos que vuelve: las que vienen de más lejos pasan por afuera de las más cercanas.
 * Así varias vueltas al mismo nodo quedan anidadas, como paréntesis, en vez de encimarse en la misma línea.
 */
const anidado = (a: number, b: number) => Math.min(90, Math.abs(a - b) * 0.18)

/**
 * El camino de una vuelta. `origen` y `destino` son las cajas de los dos nodos (en coordenadas del lienzo); sin ellas, se usa un
 * margen fijo alrededor de los puntos.
 */
export function caminoDeVuelta(forma: Exclude<FormaDeVuelta, 'curva'>, sx: number, sy: number, tx: number, ty: number, horizontal: boolean, origen?: Caja, destino?: Caja): Vuelta {
  // Todo se calcula como si el flujo corriera de izquierda a derecha: en vertical se giran los ejes a la entrada y a la salida.
  const g = (x: number, y: number): [number, number] => (horizontal ? [x, y] : [y, x])
  const girar = (c?: Caja): Caja | undefined => (c && !horizontal ? { x: c.y, y: c.x, ancho: c.alto, alto: c.ancho } : c)
  const [ax, ay] = g(sx, sy)
  const [bx, by] = g(tx, ty)
  const cajas = [girar(origen), girar(destino)].filter((c): c is Caja => Boolean(c))
  const dest = girar(destino)
  // El rodeo comparte el carril (queda compacto); el arco y la entrada por arriba se anidan para no encimarse.
  const k = forma === 'rodeo' ? 0 : anidado(ay, by) + anidado(ax, bx) * 0.3
  // Se rodea por el lado donde queda el destino: si está más arriba, por arriba; si no, por abajo.
  const arriba = by < ay - 5
  const signo = arriba ? -1 : 1
  const borde = arriba ? Math.min(ay, by, ...cajas.map((c) => c.y)) - AFUERA - k : Math.max(ay, by, ...cajas.map((c) => c.y + c.alto)) + AFUERA + k
  const salida = ax + AFUERA + k
  const llegada = bx - AFUERA - k
  const volver = (puntos: [number, number][]) => puntos.map(([x, y]) => g(x, y))

  if (forma === 'rodeo') {
    const puntos = volver([[ax, ay], [salida, ay], [salida, borde], [llegada, borde], [llegada, by], [bx, by]])
    return { camino: quebrada(puntos), rotulo: g((ax + bx) / 2, borde) }
  }
  if (forma === 'arco') {
    const c1 = g(salida + 60, borde + signo * 40)
    const c2 = g(llegada - 60, borde + signo * 40)
    const [p0x, p0y] = g(ax, ay)
    const [p3x, p3y] = g(bx, by)
    return {
      camino: `M ${p0x} ${p0y} C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p3x} ${p3y}`,
      rotulo: [cubica(0.5, p0x, c1[0], c2[0], p3x), cubica(0.5, p0y, c1[1], c2[1], p3y)],
    }
  }
  // Por arriba (o por abajo) del nodo: llega al centro de ese borde, bajando derecho.
  const centro = dest ? dest.x + dest.ancho / 2 : bx + 40
  const tope = dest ? (arriba ? dest.y + dest.alto : dest.y) : by - signo * 20
  const puntos = volver([[ax, ay], [salida, ay], [salida, borde], [centro, borde], [centro, tope]])
  return { camino: quebrada(puntos), rotulo: g((salida + centro) / 2, borde) }
}
