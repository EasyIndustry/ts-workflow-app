/**
 * Los nodos de un flujo, como datos: qué guarda cada tipo y lo que se puede decir de un nodo sin dibujarlo (cómo se llama su tipo,
 * qué salidas tiene). Sin React ni librerías: lo usan la interfaz, el servidor y las herramientas para agentes.
 */

type Nombrado = { id: string; nombre: string }

/**
 * Un evento que escucha una espera. `accion` es el id de la acción del sistema que lo produce: cuando una persona (o un agente)
 * hace esa acción, ocurre este evento. El flujo no ejecuta esa acción: decide si se puede.
 */
export type EventoEscuchado = Nombrado & {
  accion?: string
  /**
   * Lo que conviene que se cumpla al hacer la acción, como una condición (igual que la de una rama). No la impide: el sistema la
   * evalúa y se lo muestra a la persona. Es la «sugerencia» del motor.
   */
  conviene?: Record<string, unknown>
}

/**
 * Una rama de una decisión. `condicion` es lo que evalúa: una condición del registro con sus parámetros
 * (`{ condicion, params }`) o una combinación de varias (`todas`, `alguna`, `no`). Sin ella, la rama solo tiene nombre y el flujo
 * no se puede ejecutar.
 */
export type Rama = Nombrado & { condicion?: Record<string, unknown> }

/**
 * Un evento: algo que pasa afuera del flujo y que el flujo atrapa.
 * - `inicio`: lo que arranca el flujo.
 * - `fin`: donde termina. En un subflujo, su nombre es el resultado con el que sale. Si es un `rechazo`, no termina nada: la
 *   acción no se permite.
 * - `espera`: el flujo se detiene hasta que pase uno de los `eventos` que escucha, y sale por el primero que ocurra.
 * - `interrupcion`: un evento que puede llegar en cualquier momento, salvo en las esperas de `excepto`. Desvía el flujo en curso
 *   o, si es `lateral`, hace lo suyo sin moverlo de donde estaba.
 */
export type DatosEvento = {
  variante: 'inicio' | 'espera' | 'fin' | 'interrupcion'
  nombre: string
  /** En una espera: los eventos que escucha, con una salida cada uno. Vacía, la espera solo se deja por una interrupción. */
  eventos?: readonly EventoEscuchado[]
  /** En un inicio o una interrupción: el id de la acción del sistema que lo produce. */
  accion?: string
  /**
   * En un fin: es un rechazo. La acción que trajo el flujo hasta acá no se permite y todo sigue donde estaba; el nombre es el
   * motivo, que es lo que se le dice a la persona.
   */
  rechazo?: boolean
  /**
   * En un rechazo: lo que se le dice a la persona. Si falta, el motor arma el texto con las condiciones que no se cumplieron, que
   * suele ser más preciso.
   */
  mensaje?: string
  /** En una interrupción: lo que conviene que se cumpla al hacer la acción. No la impide (ver `EventoEscuchado.conviene`). */
  conviene?: Record<string, unknown>
  /** En una interrupción: los ids de las esperas donde no aplica. */
  excepto?: readonly string[]
  /**
   * En una interrupción: no desvía el flujo. Hace lo que tiene en su camino y el flujo sigue parado donde estaba; el fin de ese
   * camino solo termina el camino. Es el evento «que no interrumpe» de BPMN, de borde punteado.
   */
  lateral?: boolean
}

/**
 * Algo que el flujo hace por su cuenta: `capacidad` es su id en el registro y `params`, los datos con los que la llama. No es lo que
 * hace la persona: eso es el evento de una espera.
 */
export type DatosFuncion = { nombre: string; capacidad?: string; params?: Record<string, unknown> }

/** Una decisión: evalúa sus ramas en orden y sale por la primera que se cumple, o por «si no». Solo lee. */
export type DatosDecision = { nombre: string; ramas: readonly Rama[] }

/** Otro flujo usado como un nodo, en una versión fija. Sus salidas son los fines de ese flujo. */
export type DatosSubflujo = { nombre: string; flujo: string; version: number; salidas: readonly Nombrado[] }

type Guardado<D, T extends string> = { id: string; type: T; position: { x: number; y: number }; data: D }

/** Un nodo tal como se guarda: sin nada que sea solo de la pantalla. */
export type NodoGuardado = Guardado<DatosEvento, 'evento'> | Guardado<DatosFuncion, 'funcion'> | Guardado<DatosDecision, 'decision'> | Guardado<DatosSubflujo, 'subflujo'>

/** Una flecha tal como se guarda: de qué salida de qué nodo, a qué nodo. */
export type FlechaGuardada = { id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }

export const SALIDA_SI_NO = 'sino'

export const SALIDA_UNICA = 'salida'

const VARIANTES = { inicio: 'Inicio', fin: 'Fin', espera: 'Espera', interrupcion: 'Interrupción' }
const TIPOS = { funcion: 'Función', decision: 'Decisión', subflujo: 'Subflujo' }

/** El nombre del tipo de nodo, como se le dice a una persona. */
export function tipoDeNodo(nodo: NodoGuardado): string {
  if (nodo.type === 'evento') return nodo.data.variante === 'fin' && nodo.data.rechazo ? 'Rechazo' : VARIANTES[nodo.data.variante]
  return TIPOS[nodo.type ?? 'funcion']
}

/** Cómo nombrar un nodo en una frase: «Función «Avisar al responsable»». */
export function rotuloDeNodo(nodo: NodoGuardado): string {
  return `${tipoDeNodo(nodo)} «${nodo.data.nombre}»`
}

/** Las salidas de un nodo, en orden. Una salida sin nombre es la única que tiene. Un fin no tiene ninguna. */
export function salidasDe(nodo: NodoGuardado): readonly { id: string; nombre?: string }[] {
  switch (nodo.type) {
    case 'evento':
      if (nodo.data.variante === 'fin') return []
      // Una espera sale por sus eventos. Si no declara ninguno (lista vacía), no tiene salidas: se deja por una interrupción.
      return nodo.data.variante === 'espera' && nodo.data.eventos ? nodo.data.eventos : [{ id: SALIDA_UNICA }]
    case 'decision':
      return [...nodo.data.ramas, { id: SALIDA_SI_NO, nombre: 'si no' }]
    case 'subflujo':
      return nodo.data.salidas
    default:
      return [{ id: SALIDA_UNICA }]
  }
}

/** Si al nodo le pueden llegar flechas. Un inicio y una interrupción no reciben: son por donde se entra al flujo. */
export function esEntrada(nodo: NodoGuardado): boolean {
  return nodo.type === 'evento' && (nodo.data.variante === 'inicio' || nodo.data.variante === 'interrupcion')
}

export function esFin(nodo: NodoGuardado): boolean {
  return nodo.type === 'evento' && nodo.data.variante === 'fin'
}

/** Si el nodo es un rechazo: un fin que no termina el flujo, sino que no deja pasar la acción. */
export function esRechazo(nodo: NodoGuardado): boolean {
  return nodo.type === 'evento' && nodo.data.variante === 'fin' && nodo.data.rechazo === true
}

/**
 * El papel del nodo para acomodarlo en el lienzo: por dónde arranca (`inicio`), otra forma de entrar (`entrada`, una interrupción),
 * una entrada que no mueve el flujo (`lateral`) o un fin. Los demás no tienen un papel especial.
 */
export function rolParaAcomodar(nodo: NodoGuardado): 'inicio' | 'entrada' | 'lateral' | 'fin' | undefined {
  if (nodo.type !== 'evento') return undefined
  switch (nodo.data.variante) {
    case 'inicio':
      return 'inicio'
    case 'interrupcion':
      return nodo.data.lateral ? 'lateral' : 'entrada'
    case 'fin':
      return 'fin'
    default:
      return undefined
  }
}
