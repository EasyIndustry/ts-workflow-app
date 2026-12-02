import type { ConectorDeAgente } from '../../modelo/agente.js';
export interface OpcionesHttp {
    /** La URL del servidor del sistema que atiende al agente. */
    url: string;
    /** Encabezados para el pedido (por ejemplo, la sesión de la persona). */
    encabezados?: Record<string, string>;
    nombre?: string;
}
/**
 * Un conector que le pasa cada pedido a un servidor del propio sistema: un POST con `{ sistema, mensajes, herramientas }` que
 * contesta una `RespuestaDelAgente` en JSON. El servidor elige el servicio de IA y guarda sus claves; la página nunca las ve. Es
 * la forma recomendada para producción.
 */
export declare function crearConectorHttp(opciones: OpcionesHttp): ConectorDeAgente;
