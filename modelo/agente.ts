/**
 * El modo agente, como datos: cómo se habla con un servicio de IA sin atarse a ninguno (`ConectorDeAgente`), y las herramientas con
 * las que el agente trabaja sobre el flujo que está abierto en el lienzo. Sin React ni librerías: las herramientas reciben el
 * contenido y devuelven el contenido nuevo, así se prueban solas.
 *
 * Un agente nunca publica: no hay herramienta para eso.
 */
import type { ContenidoDeFlujo, Capacidad, ContratoDeSubflujo, TipoDeFlujo } from './flujo.js'
import { GUIA_DE_NODOS } from './guia.js'
import { salidasDe, SALIDA_UNICA, esEntrada, rotuloDeNodo, type FlechaGuardada, type NodoGuardado } from './nodos.js'
import { verificarFlujo } from './verificar.js'

// ── La conversación, sin atarse a un servicio ──────────────────────────────────────────────────────────────────────────────

/** Una llamada del agente a una herramienta. */
export interface LlamadaAHerramienta {
  id: string
  nombre: string
  entrada: Record<string, unknown>
}

/** Lo que devolvió una herramienta. `error` avisa que no se pudo, para que el agente corrija. */
export interface ResultadoDeHerramienta {
  id: string
  contenido: string
  error?: boolean
}

/**
 * Un mensaje de la conversación. El del agente puede traer `nativo`: su respuesta tal como la devolvió el servicio. El conector que
 * la produjo la vuelve a mandar igual en el próximo pedido (algunos servicios lo exigen, por ejemplo para su razonamiento).
 */
export type MensajeDeAgente =
  | { rol: 'persona'; texto: string }
  | { rol: 'agente'; texto: string; llamadas: readonly LlamadaAHerramienta[]; nativo?: unknown; conector?: string }
  | { rol: 'resultados'; resultados: readonly ResultadoDeHerramienta[] }

/** Una herramienta, como se le describe al servicio: nombre, para qué sirve y el JSON Schema de su entrada. */
export interface DescripcionDeHerramienta {
  nombre: string
  descripcion: string
  esquema: Record<string, unknown>
}

export interface PedidoAlAgente {
  /** Las instrucciones de fondo. */
  sistema: string
  mensajes: readonly MensajeDeAgente[]
  herramientas: readonly DescripcionDeHerramienta[]
  /** Para cortar el pedido. */
  senal?: AbortSignal
  /** Se llama con cada trozo de texto a medida que llega, si el servicio lo manda de a poco. */
  alEscribir?: (trozo: string) => void
}

/**
 * Por qué terminó una respuesta:
 * - `listo`: el agente terminó y le habla a la persona.
 * - `herramientas`: pidió usar herramientas; hay que ejecutarlas y volver a preguntarle.
 * - `cortado`: se quedó sin espacio para responder. Si pidió herramientas, no se ejecutan (pueden haber llegado incompletas).
 * - `rechazo`: el servicio no quiso responder.
 */
export interface RespuestaDelAgente {
  texto: string
  llamadas: readonly LlamadaAHerramienta[]
  fin: 'listo' | 'herramientas' | 'cortado' | 'rechazo'
  /** La respuesta tal como vino del servicio, para devolverla igual en el próximo pedido. */
  nativo?: unknown
}

/**
 * Cómo se habla con un servicio de IA. La app no sabe de ninguno: quien la monta pasa conectores (hay de fábrica en
 * `ts-workflow-app/conectores`, o se escribe uno propio). Un conector recibe la conversación entera en cada pedido.
 */
export interface ConectorDeAgente {
  /** Un nombre corto, para mostrar. */
  nombre: string
  responder(pedido: PedidoAlAgente): Promise<RespuestaDelAgente>
}

// ── Las herramientas sobre el lienzo ───────────────────────────────────────────────────────────────────────────────────────

/** Lo que el agente puede saber del sistema donde está el flujo. */
export interface ContextoDelAgente {
  capacidades: readonly Capacidad[]
  subflujos: readonly ContratoDeSubflujo[]
  tipo: TipoDeFlujo
}

/** Algo que la herramienta le pide a la pantalla, además de cambiar el contenido. */
export type EfectoEnPantalla = { tipo: 'acomodar' } | { tipo: 'enfocar'; nodos: readonly string[] }

export interface Ejecucion {
  /** El contenido después de la herramienta. Si no cambió, es el mismo objeto. */
  contenido: ContenidoDeFlujo
  resultado: string
  error?: boolean
  efecto?: EfectoEnPantalla
  /** Una línea para mostrarle a la persona qué hizo, si cambió algo o hizo algo visible. */
  hecho?: string
}

const objeto = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false })
const cadena = (descripcion: string) => ({ type: 'string', description: descripcion })

export const HERRAMIENTAS_DEL_LIENZO: readonly DescripcionDeHerramienta[] = [
  { nombre: 'leer_flujo', descripcion: 'El flujo que está abierto en el lienzo: sus nodos (sin posiciones) y sus flechas. Leelo antes de cambiar algo.', esquema: objeto() },
  {
    nombre: 'capacidades_listar',
    descripcion: 'Lo que existe en este sistema: acciones (las hace una persona: van en los eventos), efectos (los hace el flujo: van en las funciones) y condiciones (van en las ramas), con el schema de sus parámetros. `buscar` filtra por texto.',
    esquema: objeto({ buscar: cadena('Texto a buscar en el id, el nombre o la descripción.') }),
  },
  { nombre: 'subflujos_listar', descripcion: 'Los subflujos publicados que se pueden usar en un nodo de subflujo, con sus versiones y salidas.', esquema: objeto() },
  {
    nombre: 'agregar_nodo',
    descripcion: 'Agrega un nodo al lienzo. `type` y `data` siguen la tabla de nodos de la guía. Si no das `id`, se arma uno con el nombre. Devuelve el id.',
    esquema: objeto(
      { id: cadena('Opcional. Letras, números y guiones.'), type: { type: 'string', enum: ['evento', 'funcion', 'decision', 'subflujo'] }, data: { type: 'object', description: 'Los datos del nodo, con su «nombre».' } },
      ['type', 'data'],
    ),
  },
  {
    nombre: 'cambiar_nodo',
    descripcion: 'Cambia los datos de un nodo: los campos de `data` reemplazan a los que tenía; los demás quedan. Para borrar un campo, mandalo en null. Si cambian sus salidas, se quitan las flechas de las salidas que ya no existen.',
    esquema: objeto({ id: cadena('El id del nodo.'), data: { type: 'object' } }, ['id', 'data']),
  },
  { nombre: 'quitar_nodo', descripcion: 'Quita un nodo y todas sus flechas.', esquema: objeto({ id: cadena('El id del nodo.') }, ['id']) },
  {
    nombre: 'unir',
    descripcion: 'Une la salida de un nodo con otro nodo. Si esa salida ya tenía flecha, la reemplaza (cada salida tiene una sola). `salida` es el id de la salida (el de la rama, el del evento, «sino»…); si el nodo tiene una sola, se puede omitir.',
    esquema: objeto({ desde: cadena('El id del nodo de donde sale.'), salida: cadena('El id de la salida.'), hacia: cadena('El id del nodo adonde llega.') }, ['desde', 'hacia']),
  },
  {
    nombre: 'desunir',
    descripcion: 'Quita la flecha de una salida de un nodo (o todas las que van de `desde` a `hacia`).',
    esquema: objeto({ desde: cadena('El id del nodo de donde sale.'), salida: cadena('El id de la salida.'), hacia: cadena('El id del nodo adonde llega.') }, ['desde']),
  },
  { nombre: 'verificar', descripcion: 'Los problemas del flujo tal como está en el lienzo. Los de nivel «error» impiden publicarlo; los de «aviso», no.', esquema: objeto() },
  { nombre: 'acomodar', descripcion: 'Acomoda solos los nodos del lienzo para que se lea bien. Usala después de agregar varios nodos.', esquema: objeto() },
  {
    nombre: 'enfocar',
    descripcion: 'Centra el lienzo en uno o más nodos y los selecciona, para mostrarle algo a la persona.',
    esquema: objeto({ nodos: { type: 'array', items: { type: 'string' }, description: 'Los ids de los nodos.' } }, ['nodos']),
  },
]

/** Las instrucciones de fondo del agente que trabaja en el lienzo. */
export function instruccionesDelAgente(contexto: ContextoDelAgente): string {
  return `Trabajás junto a una persona sobre un flujo que está abierto en su pantalla. Cada herramienta que usás cambia el lienzo en el momento y la persona lo ve.

- Antes de cambiar algo, leé el flujo con \`leer_flujo\`. Para saber qué acciones, efectos y condiciones existen, usá \`capacidades_listar\`: no inventes ids.
- Hacé lo que te piden, de a pasos chicos. Después de agregar varios nodos, usá \`acomodar\`. Al terminar, usá \`verificar\` y corregí los errores que puedas.
- Vos no publicás ni guardás: eso lo decide la persona. Cuando termines, decile en pocas palabras qué cambiaste y qué le queda por revisar.
- Respondé en el idioma de la persona, corto y claro.

El flujo que se edita es un **${contexto.tipo}**.

${GUIA_DE_NODOS}`
}

const texto = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const json = (v: unknown) => JSON.stringify(v, null, 2)

function idNuevo(nombre: string, usados: ReadonlySet<string>): string {
  const base =
    nombre
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'nodo'
  let id = base
  for (let i = 2; usados.has(id); i++) id = `${base}-${i}`
  return id
}

/** Revisa que los datos de un nodo tengan lo mínimo de su tipo. Devuelve el problema, o nada. */
function problemaDeDatos(type: string, data: Record<string, unknown>): string | undefined {
  if (!texto(data['nombre'])) return 'Falta «data.nombre».'
  if (type === 'evento' && !['inicio', 'espera', 'fin', 'interrupcion'].includes(String(data['variante']))) return '«data.variante» tiene que ser inicio, espera, fin o interrupcion.'
  if (type === 'decision' && !Array.isArray(data['ramas'])) return 'Una decisión lleva «data.ramas»: una lista de { id, nombre, condicion? }.'
  if (type === 'subflujo' && (typeof data['flujo'] !== 'string' || typeof data['version'] !== 'number' || !Array.isArray(data['salidas']))) return 'Un subflujo lleva «data.flujo», «data.version» y «data.salidas», tal cual salen de subflujos_listar.'
  for (const lista of ['ramas', 'eventos', 'salidas']) {
    const v = data[lista]
    if (v !== undefined && (!Array.isArray(v) || !v.every((x) => esObjeto(x) && texto(x['id']) && typeof x['nombre'] === 'string'))) return `«data.${lista}» tiene que ser una lista de { id, nombre }.`
  }
  return undefined
}

/** Saca las flechas de salidas que el nodo ya no tiene. */
function sinFlechasHuerfanas(nodo: NodoGuardado, flechas: readonly FlechaGuardada[]): FlechaGuardada[] {
  const salidas = new Set(salidasDe(nodo).map((s) => s.id))
  return flechas.filter((f) => f.source !== nodo.id || salidas.has(f.sourceHandle ?? SALIDA_UNICA))
}

/** Un lugar libre para un nodo nuevo: a la derecha de todo lo que hay. Después «acomodar» lo ubica bien. */
function lugarLibre(nodos: readonly NodoGuardado[]) {
  if (nodos.length === 0) return { x: 0, y: 0 }
  return { x: Math.max(...nodos.map((n) => n.position.x)) + 260, y: Math.min(...nodos.map((n) => n.position.y)) }
}

/**
 * Ejecuta una herramienta del lienzo sobre el contenido. No tira errores: si algo está mal, lo devuelve como resultado con
 * `error`, para que el agente lo lea y corrija.
 */
export function ejecutarHerramienta(nombre: string, entrada: unknown, contenido: ContenidoDeFlujo, contexto: ContextoDelAgente): Ejecucion {
  const args = esObjeto(entrada) ? entrada : {}
  const mal = (resultado: string): Ejecucion => ({ contenido, resultado, error: true })
  const { nodos, flechas } = contenido
  const nodo = (id: unknown) => nodos.find((n) => n.id === id)

  switch (nombre) {
    case 'leer_flujo':
      return {
        contenido,
        resultado: json({
          nodos: nodos.map(({ id, type, data }) => ({ id, type, data })),
          flechas: flechas.map((f) => ({ desde: f.source, salida: f.sourceHandle ?? SALIDA_UNICA, hacia: f.target })),
        }),
      }

    case 'capacidades_listar': {
      const buscar = texto(args['buscar'])?.toLowerCase()
      const lista = buscar ? contexto.capacidades.filter((c) => `${c.id} ${c.nombre} ${c.descripcion ?? ''}`.toLowerCase().includes(buscar)) : contexto.capacidades
      return { contenido, resultado: json(lista.map((c) => ({ ...c, tipo: c.tipo ?? 'accion' }))) }
    }

    case 'subflujos_listar':
      return { contenido, resultado: json(contexto.subflujos) }

    case 'agregar_nodo': {
      const type = String(args['type'])
      if (!['evento', 'funcion', 'decision', 'subflujo'].includes(type)) return mal('«type» tiene que ser evento, funcion, decision o subflujo.')
      if (!esObjeto(args['data'])) return mal('Falta «data».')
      const data = args['data']
      const problema = problemaDeDatos(type, data)
      if (problema) return mal(problema)
      const usados = new Set(nodos.map((n) => n.id))
      const pedido = texto(args['id'])
      if (pedido && usados.has(pedido)) return mal(`Ya hay un nodo con el id «${pedido}».`)
      const id = pedido ?? idNuevo(String(data['nombre']), usados)
      const nuevo = { id, type, position: lugarLibre(nodos), data } as NodoGuardado
      return { contenido: { nodos: [...nodos, nuevo], flechas }, resultado: json({ id, salidas: salidasDe(nuevo) }), hecho: `Agregó ${rotuloDeNodo(nuevo)}` }
    }

    case 'cambiar_nodo': {
      const viejo = nodo(args['id'])
      if (!viejo) return mal(`No hay un nodo con el id «${String(args['id'])}».`)
      if (!esObjeto(args['data'])) return mal('Falta «data».')
      const data: Record<string, unknown> = { ...viejo.data }
      for (const [clave, valor] of Object.entries(args['data'])) {
        if (valor === null) delete data[clave]
        else data[clave] = valor
      }
      const problema = problemaDeDatos(viejo.type, data)
      if (problema) return mal(problema)
      const cambiado = { ...viejo, data } as NodoGuardado
      return {
        contenido: { nodos: nodos.map((n) => (n.id === viejo.id ? cambiado : n)), flechas: sinFlechasHuerfanas(cambiado, flechas) },
        resultado: json({ id: viejo.id, salidas: salidasDe(cambiado) }),
        hecho: `Cambió ${rotuloDeNodo(cambiado)}`,
      }
    }

    case 'quitar_nodo': {
      const viejo = nodo(args['id'])
      if (!viejo) return mal(`No hay un nodo con el id «${String(args['id'])}».`)
      return {
        contenido: { nodos: nodos.filter((n) => n.id !== viejo.id), flechas: flechas.filter((f) => f.source !== viejo.id && f.target !== viejo.id) },
        resultado: 'Listo.',
        hecho: `Quitó ${rotuloDeNodo(viejo)}`,
      }
    }

    case 'unir': {
      const desde = nodo(args['desde'])
      const hacia = nodo(args['hacia'])
      if (!desde) return mal(`No hay un nodo con el id «${String(args['desde'])}».`)
      if (!hacia) return mal(`No hay un nodo con el id «${String(args['hacia'])}».`)
      if (esEntrada(hacia)) return mal(`${rotuloDeNodo(hacia)} no recibe flechas: es por donde se entra al flujo.`)
      const salidas = salidasDe(desde)
      if (salidas.length === 0) return mal(`${rotuloDeNodo(desde)} no tiene salidas.`)
      const pedida = texto(args['salida'])
      const salida = pedida ? salidas.find((s) => s.id === pedida) : salidas.length === 1 ? salidas[0] : undefined
      if (!salida) return mal(`${pedida ? `«${pedida}» no es una salida de` : 'Elegí la salida de'} ${rotuloDeNodo(desde)}: ${salidas.map((s) => `«${s.id}»${s.nombre ? ` (${s.nombre})` : ''}`).join(', ')}.`)
      const flecha: FlechaGuardada = { id: `${desde.id}-${salida.id}-${hacia.id}`, source: desde.id, sourceHandle: salida.id, target: hacia.id }
      return {
        contenido: { nodos, flechas: [...flechas.filter((f) => !(f.source === desde.id && (f.sourceHandle ?? SALIDA_UNICA) === salida.id)), flecha] },
        resultado: 'Listo.',
        hecho: `Unió «${desde.data.nombre}»${salida.nombre ? ` (${salida.nombre})` : ''} → «${hacia.data.nombre}»`,
      }
    }

    case 'desunir': {
      const desde = texto(args['desde'])
      const salida = texto(args['salida'])
      const hacia = texto(args['hacia'])
      const quedan = flechas.filter((f) => !(f.source === desde && (!salida || (f.sourceHandle ?? SALIDA_UNICA) === salida) && (!hacia || f.target === hacia)))
      if (quedan.length === flechas.length) return mal('No había ninguna flecha así.')
      return { contenido: { nodos, flechas: quedan }, resultado: `Quitó ${flechas.length - quedan.length} flecha(s).`, hecho: `Quitó ${flechas.length - quedan.length} flecha(s) de «${String(nodo(desde)?.data.nombre ?? desde)}»` }
    }

    case 'verificar': {
      const problemas = verificarFlujo(contenido, contexto.capacidades.map((c) => c.id), { tipo: contexto.tipo, subflujos: contexto.subflujos })
      return { contenido, resultado: problemas.length ? json(problemas) : 'Sin problemas.', hecho: `Verificó: ${problemas.filter((p) => p.nivel === 'error').length} error(es), ${problemas.filter((p) => p.nivel === 'aviso').length} aviso(s)` }
    }

    case 'acomodar':
      return { contenido, resultado: 'Listo: el lienzo se acomodó.', efecto: { tipo: 'acomodar' }, hecho: 'Acomodó el lienzo' }

    case 'enfocar': {
      const ids = Array.isArray(args['nodos']) ? args['nodos'].filter((x): x is string => typeof x === 'string' && Boolean(nodo(x))) : []
      if (ids.length === 0) return mal('Ninguno de esos ids es un nodo del lienzo.')
      return { contenido, resultado: 'Listo.', efecto: { tipo: 'enfocar', nodos: ids }, hecho: `Mostró ${ids.length === 1 ? rotuloDeNodo(nodo(ids[0])!) : `${ids.length} nodos`}` }
    }

    default:
      return mal(`No existe la herramienta «${nombre}».`)
  }
}

/** Cuántas veces seguidas puede el agente pedir herramientas antes de que se lo corte. */
export const VUELTAS_MAXIMAS = 25

export interface OpcionesDelTurno {
  conector: ConectorDeAgente
  /** La conversación hasta acá, con el mensaje nuevo de la persona al final. */
  mensajes: readonly MensajeDeAgente[]
  contexto: ContextoDelAgente
  /** El contenido del lienzo en este momento. Se lee antes de cada herramienta: la persona puede estar editando a la vez. */
  leer: () => ContenidoDeFlujo
  /** Pone el contenido nuevo en el lienzo (y hace el efecto en pantalla, si hay). */
  aplicar: (contenido: ContenidoDeFlujo, efecto?: EfectoEnPantalla) => void | Promise<void>
  /** Cada vez que cambia la conversación (llega texto, se ejecuta una herramienta), con la conversación entera. */
  alCambiar?: (mensajes: readonly MensajeDeAgente[], escribiendo: string) => void
  /** Lo que el agente hizo con cada llamada, en una línea para la persona (o el problema, si no se pudo). */
  alHacer?: (llamada: LlamadaAHerramienta, hecho: string, error: boolean) => void
  senal?: AbortSignal
}

/**
 * Un turno del agente: le pregunta, ejecuta las herramientas que pide sobre el lienzo y le devuelve los resultados, hasta que
 * termina de hablar (o se corta). Devuelve la conversación entera. Si el servicio falla, el error sube: la conversación hasta el
 * último paso completo queda en `alCambiar`.
 */
export async function turnoDelAgente(opciones: OpcionesDelTurno): Promise<MensajeDeAgente[]> {
  const { conector, contexto, leer, aplicar, alCambiar, alHacer, senal } = opciones
  const mensajes = [...opciones.mensajes]
  const sistema = instruccionesDelAgente(contexto)
  for (let vuelta = 0; vuelta < VUELTAS_MAXIMAS; vuelta++) {
    let escribiendo = ''
    const respuesta = await conector.responder({
      sistema,
      mensajes,
      herramientas: HERRAMIENTAS_DEL_LIENZO,
      senal,
      alEscribir: (trozo) => {
        escribiendo += trozo
        alCambiar?.(mensajes, escribiendo)
      },
    })
    mensajes.push({ rol: 'agente', texto: respuesta.texto, llamadas: respuesta.llamadas, nativo: respuesta.nativo, conector: conector.nombre })
    alCambiar?.(mensajes, '')
    if (respuesta.llamadas.length === 0) return mensajes
    // Toda llamada lleva su resultado, aunque no se ejecute: el servicio lo exige.
    if (respuesta.fin === 'cortado' || respuesta.fin === 'rechazo' || senal?.aborted) {
      const motivo = senal?.aborted ? 'La persona cortó el turno.' : 'La respuesta llegó cortada: la herramienta no se ejecutó. Volvé a pedirla, más corta.'
      mensajes.push({ rol: 'resultados', resultados: respuesta.llamadas.map((l) => ({ id: l.id, contenido: motivo, error: true })) })
      alCambiar?.(mensajes, '')
      if (respuesta.fin === 'rechazo' || senal?.aborted) return mensajes
      continue
    }
    const resultados: ResultadoDeHerramienta[] = []
    for (const llamada of respuesta.llamadas) {
      const actual = leer()
      const hecha = ejecutarHerramienta(llamada.nombre, llamada.entrada, actual, contexto)
      if (hecha.contenido !== actual || hecha.efecto) await aplicar(hecha.contenido, hecha.efecto)
      alHacer?.(llamada, hecha.error ? hecha.resultado : (hecha.hecho ?? ''), Boolean(hecha.error))
      resultados.push({ id: llamada.id, contenido: hecha.resultado, ...(hecha.error && { error: true }) })
    }
    mensajes.push({ rol: 'resultados', resultados })
    alCambiar?.(mensajes, '')
  }
  mensajes.push({ rol: 'agente', texto: `Paré después de ${VUELTAS_MAXIMAS} pasos seguidos. Decime si sigo.`, llamadas: [] })
  alCambiar?.(mensajes, '')
  return mensajes
}
