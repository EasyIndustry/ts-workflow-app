import type { ConectorDeAgente } from '../../modelo/agente.js';
export interface OpcionesClaude {
    /** La clave de la API. Sin ella, el SDK la busca en el entorno (solo en un servidor). */
    clave?: string;
    /** Por defecto, `claude-opus-5-5`. */
    modelo?: string;
    /** Para pasar por un proxy propio que habla la misma API. */
    url?: string;
    /** Cuánto piensa antes de responder. Por defecto, `medium`. */
    esfuerzo?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
    /**
     * Si corre en el navegador. La clave queda en la página: sirve para probar con la clave propia, no para dársela a otros. Para
     * producción, conviene `crearConectorHttp` contra un servidor del sistema que guarde la clave.
     */
    enNavegador?: boolean;
}
/**
 * Un conector a Claude, con el SDK oficial. Manda el texto de a poco (`alEscribir`) y, si el modelo declina, el servicio prueba con
 * otro modelo por su cuenta (`fallbacks: "default"`).
 */
export declare function crearConectorClaude(opciones?: OpcionesClaude): ConectorDeAgente;
