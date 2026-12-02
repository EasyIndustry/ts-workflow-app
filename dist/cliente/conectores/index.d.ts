/**
 * Conectores de fábrica para el modo agente, y la lista de servicios que el panel ofrece para conectarse desde la pantalla. Quien
 * monta la app puede pasar los suyos.
 */
import type { ConectorDeAgente } from '../../modelo/agente.js';
export { crearConectorClaude, type OpcionesClaude } from './claude.js';
export { crearConectorCompatibleOpenAI, type OpcionesCompatibleOpenAI } from './compatibleOpenAI.js';
export { crearConectorHttp, type OpcionesHttp } from './http.js';
/** Un dato que pide un servicio para conectarse. Los de tipo `secreto` se muestran tapados y no se guardan en ningún lado. */
export interface CampoDeServicio {
    clave: string;
    titulo: string;
    tipo?: 'texto' | 'secreto';
    inicial?: string;
    ayuda?: string;
    opcional?: boolean;
}
/** Un servicio al que el panel del agente se puede conectar: qué datos pide y cómo arma el conector con ellos. */
export interface ServicioDeAgente {
    id: string;
    nombre: string;
    detalle?: string;
    campos: readonly CampoDeServicio[];
    crear(valores: Readonly<Record<string, string>>): ConectorDeAgente;
}
export declare const SERVICIOS_DE_FABRICA: readonly ServicioDeAgente[];
