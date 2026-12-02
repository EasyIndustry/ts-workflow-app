/**
 * El modo agente, como datos: cómo se habla con un servicio de IA sin atarse a ninguno (`ConectorDeAgente`), y las herramientas con
 * las que el agente trabaja sobre el flujo que está abierto en el lienzo. Sin React ni librerías: las herramientas reciben el
 * contenido y devuelven el contenido nuevo, así se prueban solas.
 *
 * Un agente nunca publica: no hay herramienta para eso.
 */
import type { ContenidoDeFlujo, Capacidad, ContratoDeSubflujo, TipoDeFlujo } from './flujo.js';
/** Una llamada del agente a una herramienta. */
export interface LlamadaAHerramienta {
    id: string;
    nombre: string;
    entrada: Record<string, unknown>;
}
/** Lo que devolvió una herramienta. `error` avisa que no se pudo, para que el agente corrija. */
export interface ResultadoDeHerramienta {
    id: string;
    contenido: string;
    error?: boolean;
}
/**
 * Un mensaje de la conversación. El del agente puede traer `nativo`: su respuesta tal como la devolvió el servicio. El conector que
 * la produjo la vuelve a mandar igual en el próximo pedido (algunos servicios lo exigen, por ejemplo para su razonamiento).
 */
export type MensajeDeAgente = {
    rol: 'persona';
    texto: string;
} | {
    rol: 'agente';
    texto: string;
    llamadas: readonly LlamadaAHerramienta[];
    nativo?: unknown;
    conector?: string;
} | {
    rol: 'resultados';
    resultados: readonly ResultadoDeHerramienta[];
};
/** Una herramienta, como se le describe al servicio: nombre, para qué sirve y el JSON Schema de su entrada. */
export interface DescripcionDeHerramienta {
    nombre: string;
    descripcion: string;
    esquema: Record<string, unknown>;
}
export interface PedidoAlAgente {
    /** Las instrucciones de fondo. */
    sistema: string;
    mensajes: readonly MensajeDeAgente[];
    herramientas: readonly DescripcionDeHerramienta[];
    /** Para cortar el pedido. */
    senal?: AbortSignal;
    /** Se llama con cada trozo de texto a medida que llega, si el servicio lo manda de a poco. */
    alEscribir?: (trozo: string) => void;
}
/**
 * Por qué terminó una respuesta:
 * - `listo`: el agente terminó y le habla a la persona.
 * - `herramientas`: pidió usar herramientas; hay que ejecutarlas y volver a preguntarle.
 * - `cortado`: se quedó sin espacio para responder. Si pidió herramientas, no se ejecutan (pueden haber llegado incompletas).
 * - `rechazo`: el servicio no quiso responder.
 */
export interface RespuestaDelAgente {
    texto: string;
    llamadas: readonly LlamadaAHerramienta[];
    fin: 'listo' | 'herramientas' | 'cortado' | 'rechazo';
    /** La respuesta tal como vino del servicio, para devolverla igual en el próximo pedido. */
    nativo?: unknown;
}
/**
 * Cómo se habla con un servicio de IA. La app no sabe de ninguno: quien la monta pasa conectores (hay de fábrica en
 * `ts-workflow-app/conectores`, o se escribe uno propio). Un conector recibe la conversación entera en cada pedido.
 */
export interface ConectorDeAgente {
    /** Un nombre corto, para mostrar. */
    nombre: string;
    responder(pedido: PedidoAlAgente): Promise<RespuestaDelAgente>;
}
/** Lo que el agente puede saber del sistema donde está el flujo. */
export interface ContextoDelAgente {
    capacidades: readonly Capacidad[];
    subflujos: readonly ContratoDeSubflujo[];
    tipo: TipoDeFlujo;
}
/** Algo que la herramienta le pide a la pantalla, además de cambiar el contenido. */
export type EfectoEnPantalla = {
    tipo: 'acomodar';
} | {
    tipo: 'enfocar';
    nodos: readonly string[];
};
export interface Ejecucion {
    /** El contenido después de la herramienta. Si no cambió, es el mismo objeto. */
    contenido: ContenidoDeFlujo;
    resultado: string;
    error?: boolean;
    efecto?: EfectoEnPantalla;
    /** Una línea para mostrarle a la persona qué hizo, si cambió algo o hizo algo visible. */
    hecho?: string;
}
export declare const HERRAMIENTAS_DEL_LIENZO: readonly DescripcionDeHerramienta[];
/** Las instrucciones de fondo del agente que trabaja en el lienzo. */
export declare function instruccionesDelAgente(contexto: ContextoDelAgente): string;
/**
 * Ejecuta una herramienta del lienzo sobre el contenido. No tira errores: si algo está mal, lo devuelve como resultado con
 * `error`, para que el agente lo lea y corrija.
 */
export declare function ejecutarHerramienta(nombre: string, entrada: unknown, contenido: ContenidoDeFlujo, contexto: ContextoDelAgente): Ejecucion;
/** Cuántas veces seguidas puede el agente pedir herramientas antes de que se lo corte. */
export declare const VUELTAS_MAXIMAS = 25;
export interface OpcionesDelTurno {
    conector: ConectorDeAgente;
    /** La conversación hasta acá, con el mensaje nuevo de la persona al final. */
    mensajes: readonly MensajeDeAgente[];
    contexto: ContextoDelAgente;
    /** El contenido del lienzo en este momento. Se lee antes de cada herramienta: la persona puede estar editando a la vez. */
    leer: () => ContenidoDeFlujo;
    /** Pone el contenido nuevo en el lienzo (y hace el efecto en pantalla, si hay). */
    aplicar: (contenido: ContenidoDeFlujo, efecto?: EfectoEnPantalla) => void | Promise<void>;
    /** Cada vez que cambia la conversación (llega texto, se ejecuta una herramienta), con la conversación entera. */
    alCambiar?: (mensajes: readonly MensajeDeAgente[], escribiendo: string) => void;
    /** Lo que el agente hizo con cada llamada, en una línea para la persona (o el problema, si no se pudo). */
    alHacer?: (llamada: LlamadaAHerramienta, hecho: string, error: boolean) => void;
    senal?: AbortSignal;
}
/**
 * Un turno del agente: le pregunta, ejecuta las herramientas que pide sobre el lienzo y le devuelve los resultados, hasta que
 * termina de hablar (o se corta). Devuelve la conversación entera. Si el servicio falla, el error sube: la conversación hasta el
 * último paso completo queda en `alCambiar`.
 */
export declare function turnoDelAgente(opciones: OpcionesDelTurno): Promise<MensajeDeAgente[]>;
