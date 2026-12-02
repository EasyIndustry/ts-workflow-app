import ELK from 'elkjs/lib/elk.bundled.js'
import type { Orientacion } from './orientacion'

/** Un punto de conexión de un nodo: su posición es relativa a la esquina de arriba a la izquierda de la caja. */
export interface Puerto {
  id: string
  x: number
  y: number
  ancho: number
  alto: number
  /** Si por ese punto entran flechas o salen. */
  tipo?: 'entrada' | 'salida'
}

/**
 * Qué papel cumple un nodo en el flujo, para acomodarlo:
 * - `inicio`: por donde arranca el flujo.
 * - `entrada`: otra forma de entrar, que puede llegar en cualquier momento (una interrupción).
 * - `lateral`: una entrada que no mueve el flujo: hace lo suyo y todo sigue donde estaba.
 * - `fin`: donde termina un camino.
 */
export type Rol = 'inicio' | 'entrada' | 'lateral' | 'fin'

/**
 * Dónde van las entradas (interrupciones) al acomodar:
 * - `primera-capa`: todas en la primera capa, junto al inicio. Es como se acomodaba al principio.
 * - `junto-al-destino`: el inicio solo en la primera capa; cada entrada justo antes del nodo al que lleva.
 * - `carril` (por defecto): el flujo principal se acomoda sin las entradas, y las entradas van en un carril aparte, al costado, cada una a la
 *   altura del nodo al que lleva. Las laterales van en un segundo carril, del otro lado, con su fin.
 */
export type UbicacionDeEntradas = 'primera-capa' | 'junto-al-destino' | 'carril'

export interface CajaDeNodo {
  id: string
  ancho: number
  alto: number
  /** Con los puntos de conexión, las flechas se alinean con ellos y no con el centro de la caja, y salen en su orden. */
  puertos?: readonly Puerto[]
  /** Sin rol, se deduce de los puntos: sin entrada es un inicio, sin salida es un fin. */
  rol?: Rol
}

export interface Flecha {
  id: string
  desde: string
  hacia: string
  puertoDesde?: string
  puertoHacia?: string
}

export type Posiciones = Record<string, { x: number; y: number }>

export interface OpcionesDeAcomodo {
  /** Por defecto, `carril`. */
  entradas?: UbicacionDeEntradas
}

const elk = new ELK()

const SEPARACION = 40
const ENTRE_CAPAS = 70
/** La distancia entre el flujo principal y un carril, y entre las filas de un carril. */
const AL_CARRIL = 60

function rolDe(n: CajaDeNodo): Rol | undefined {
  if (n.rol) return n.rol
  const con = (tipo: Puerto['tipo']) => n.puertos?.some((p) => p.tipo === tipo)
  if (con('entrada') && !con('salida')) return 'fin'
  if (con('salida') && !con('entrada')) return 'inicio'
  return undefined
}

/**
 * En qué capa va un nodo por lo que es: donde el flujo termina va en la última, y por donde arranca, en la primera. Así los finales
 * quedan todos al final y no a mitad de camino. Las entradas van en la primera capa solo si se pide; si no, quedan libres y el
 * acomodo las pone cerca de adonde llevan.
 */
function capaDe(n: CajaDeNodo, entradas: UbicacionDeEntradas): Record<string, string> {
  const rol = rolDe(n)
  if (rol === 'fin') return { 'elk.layered.layering.layerConstraint': 'LAST' }
  if (rol === 'inicio' || (entradas === 'primera-capa' && (rol === 'entrada' || rol === 'lateral'))) return { 'elk.layered.layering.layerConstraint': 'FIRST' }
  return {}
}

/** Acomoda con elk, en capas. */
async function enCapas(nodos: readonly CajaDeNodo[], flechas: readonly Flecha[], orientacion: Orientacion, entradas: UbicacionDeEntradas): Promise<Posiciones> {
  if (nodos.length === 0) return {}
  const ids = new Set(nodos.map((n) => n.id))
  const puertos = new Set(nodos.flatMap((n) => (n.puertos ?? []).map((p) => p.id)))
  const extremo = (nodo: string, puerto?: string) => (puerto && puertos.has(puerto) ? puerto : nodo)
  const grafo = await elk.layout({
    id: 'raiz',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': orientacion === 'horizontal' ? 'RIGHT' : 'DOWN',
      'elk.spacing.nodeNode': String(SEPARACION),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(ENTRE_CAPAS),
      // Respeta el orden en que vienen los nodos y las flechas: las ramas de una decisión quedan en su orden.
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    },
    children: nodos.map((n) => {
      const capa = capaDe(n, entradas)
      return {
        id: n.id,
        width: n.ancho,
        height: n.alto,
        ...(n.puertos?.length
          ? { layoutOptions: { 'elk.portConstraints': 'FIXED_POS', ...capa }, ports: n.puertos.map((p) => ({ id: p.id, x: p.x, y: p.y, width: p.ancho, height: p.alto })) }
          : { layoutOptions: capa }),
      }
    }),
    edges: flechas
      .filter((f) => ids.has(f.desde) && ids.has(f.hacia))
      .map((f) => ({ id: f.id, sources: [extremo(f.desde, f.puertoDesde)], targets: [extremo(f.hacia, f.puertoHacia)] })),
  })
  return Object.fromEntries((grafo.children ?? []).map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }]))
}

/**
 * Acomoda los nodos en capas siguiendo las flechas: de arriba hacia abajo en vertical, de izquierda a derecha en horizontal.
 * Devuelve la posición nueva de cada nodo. No sabe de React ni del lienzo: recibe tamaños, puntos de conexión, roles y flechas.
 */
export async function acomodar(nodos: readonly CajaDeNodo[], flechas: readonly Flecha[], orientacion: Orientacion, opciones: OpcionesDeAcomodo = {}): Promise<Posiciones> {
  const entradas = opciones.entradas ?? 'carril'
  if (entradas !== 'carril') return enCapas(nodos, flechas, orientacion, entradas)
  return enCarriles(nodos, flechas, orientacion)
}

/** Una entrada con lo que va solo detrás de ella (por ejemplo, el subflujo que revisa sus requisitos), puesto en fila. */
interface Celda {
  ids: string[]
  /** A qué nodo del flujo principal lleva: la celda se pone a su altura. */
  destino?: string
  /** El largo de la celda a lo largo del flujo y su grosor de costado. */
  largo: number
  grosor: number
}

/**
 * El acomodo en carriles. El flujo principal se acomoda sin las entradas. Cada entrada, con lo que va solo detrás de ella, es una
 * celda; las celdas van en un carril al costado del flujo (arriba en horizontal, a la izquierda en vertical), cada una terminando
 * justo antes del nodo al que lleva. Si dos celdas se pisan, la segunda pasa a otra fila del carril. Las laterales, con el fin al
 * que llegan solo ellas, se acomodan aparte y van del otro lado.
 */
async function enCarriles(nodos: readonly CajaDeNodo[], flechas: readonly Flecha[], orientacion: Orientacion): Promise<Posiciones> {
  const porId = new Map(nodos.map((n) => [n.id, n]))
  const horizontal = orientacion === 'horizontal'
  const largoDe = (n: CajaDeNodo) => (horizontal ? n.ancho : n.alto)
  const grosorDe = (n: CajaDeNodo) => (horizontal ? n.alto : n.ancho)
  const llegan = (id: string) => flechas.filter((f) => f.hacia === id).map((f) => f.desde)
  const salen = (id: string) => flechas.filter((f) => f.desde === id).map((f) => f.hacia)

  const deEntrada = nodos.filter((n) => rolDe(n) === 'entrada').map((n) => n.id)
  const laterales = nodos.filter((n) => rolDe(n) === 'lateral').map((n) => n.id)
  const apartados = new Set([...deEntrada, ...laterales])

  // Lo que va solo detrás de una entrada: le llegan flechas solo de ella (o de lo que ya va detrás), y no es un fin.
  const celdaDe = (entrada: string): string[] => {
    const ids = [entrada]
    for (let i = 0; i < ids.length && ids.length < 4; i++) {
      for (const siguiente of salen(ids[i]!)) {
        const n = porId.get(siguiente)
        if (!n || apartados.has(siguiente) || rolDe(n) === 'fin' || ids.includes(siguiente)) continue
        if (llegan(siguiente).every((d) => ids.includes(d))) ids.push(siguiente)
      }
    }
    return ids
  }

  const celdas: Celda[] = deEntrada.map((entrada) => {
    const ids = celdaDe(entrada)
    for (const id of ids) apartados.add(id)
    const cajas = ids.map((id) => porId.get(id)!)
    return { ids, largo: cajas.reduce((s, c) => s + largoDe(c), 0) + SEPARACION * (cajas.length - 1), grosor: Math.max(...cajas.map(grosorDe)) }
  })
  for (const c of celdas) c.destino = c.ids.flatMap(salen).find((d) => !apartados.has(d))

  // Las laterales y lo que va solo detrás de ellas, incluido el fin al que llegan solo ellas.
  const ladoLateral = new Set(laterales)
  for (const id of laterales) for (const otro of celdaDe(id)) ladoLateral.add(otro)
  for (const n of nodos) if (rolDe(n) === 'fin' && llegan(n.id).length > 0 && llegan(n.id).every((d) => ladoLateral.has(d))) ladoLateral.add(n.id)
  for (const id of ladoLateral) apartados.add(id)

  // Un fin al que solo llegan flechas desde los carriles (por ejemplo, el rechazo de los requisitos) va después del final del
  // flujo, a mitad de altura: le llegan flechas de los dos carriles.
  const finesDelCarril = nodos.filter((n) => !apartados.has(n.id) && rolDe(n) === 'fin' && llegan(n.id).length > 0 && llegan(n.id).every((d) => apartados.has(d)))
  for (const n of finesDelCarril) apartados.add(n.id)

  const principal = nodos.filter((n) => !apartados.has(n.id))
  const posiciones = await enCapas(principal, flechas, orientacion, 'primera-capa')

  // Los bordes del flujo principal: a lo largo (donde arranca) y de costado (sus dos lados).
  const largoEn = (id: string) => (horizontal ? posiciones[id]!.x : posiciones[id]!.y)
  const costadoEn = (id: string) => (horizontal ? posiciones[id]!.y : posiciones[id]!.x)
  const ubicados = principal.filter((n) => posiciones[n.id])
  const arranque = Math.min(0, ...ubicados.map((n) => largoEn(n.id)))
  const costadoMin = Math.min(0, ...ubicados.map((n) => costadoEn(n.id)))
  const costadoMax = Math.max(0, ...ubicados.map((n) => costadoEn(n.id) + grosorDe(n)))
  const final = Math.max(arranque, ...ubicados.map((n) => largoEn(n.id) + largoDe(n)))
  const poner = (id: string, largo: number, costado: number) => {
    posiciones[id] = horizontal ? { x: largo, y: costado } : { x: costado, y: largo }
  }

  let apilado = (costadoMin + costadoMax) / 2 - finesDelCarril.reduce((s, n) => s + grosorDe(n) + SEPARACION, 0) / 2
  for (const n of finesDelCarril) {
    poner(n.id, final + ENTRE_CAPAS, apilado)
    apilado += grosorDe(n) + SEPARACION
  }

  // Las celdas, por el orden del nodo al que llevan. Cada una quiere terminar justo antes de su destino; va en la primera fila
  // del carril donde no pisa a la anterior.
  const filas: { hasta: number; grosor: number }[] = []
  const ordenadas = celdas
    .map((c) => ({ c, quiere: c.destino && posiciones[c.destino] ? largoEn(c.destino) - SEPARACION - c.largo : arranque }))
    .sort((a, b) => a.quiere - b.quiere)
  const enFila: { c: Celda; fila: number; desde: number }[] = []
  for (const { c, quiere } of ordenadas) {
    let fila = filas.findIndex((f) => f.hasta + SEPARACION <= quiere)
    if (fila < 0) {
      fila = filas.length
      filas.push({ hasta: -Infinity, grosor: 0 })
    }
    const desde = Math.max(quiere, filas[fila]!.hasta + SEPARACION)
    filas[fila] = { hasta: desde + c.largo, grosor: Math.max(filas[fila]!.grosor, c.grosor) }
    enFila.push({ c, fila, desde })
  }
  // La fila 0 es la más cercana al flujo; las demás se alejan.
  const bordeDeFila: number[] = []
  let borde = costadoMin - AL_CARRIL
  for (const f of filas) {
    bordeDeFila.push(borde - f.grosor)
    borde -= f.grosor + AL_CARRIL / 2
  }
  for (const { c, fila, desde } of enFila) {
    let largo = desde
    for (const id of c.ids) {
      const n = porId.get(id)!
      poner(id, largo, bordeDeFila[fila]! + (filas[fila]!.grosor - grosorDe(n)) / 2)
      largo += largoDe(n) + SEPARACION
    }
  }

  // Las laterales: un acomodo aparte, del otro lado del flujo, desde donde el flujo arranca.
  const deLaterales = nodos.filter((n) => ladoLateral.has(n.id))
  if (deLaterales.length > 0) {
    const aparte = await enCapas(deLaterales, flechas, orientacion, 'primera-capa')
    const xs = deLaterales.map((n) => aparte[n.id]!)
    const minLargo = Math.min(...xs.map((p) => (horizontal ? p.x : p.y)))
    const minCostado = Math.min(...xs.map((p) => (horizontal ? p.y : p.x)))
    for (const n of deLaterales) {
      const p = aparte[n.id]!
      poner(n.id, arranque + (horizontal ? p.x : p.y) - minLargo, costadoMax + AL_CARRIL + (horizontal ? p.y : p.x) - minCostado)
    }
  }
  return posiciones
}
