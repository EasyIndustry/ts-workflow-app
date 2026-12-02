import type { ConectorDeAgente } from '../../modelo/agente.js';
export interface OpcionesCompatibleOpenAI {
    /** La URL base del servicio, la que termina antes de `/chat/completions` (por ejemplo, `http://localhost:11434/v1`). */
    url: string;
    modelo: string;
    /** Si el servicio la pide. */
    clave?: string;
    /** Un nombre para mostrar. Por defecto, el del modelo. */
    nombre?: string;
}
/**
 * Un conector a cualquier servicio que hable el formato de «chat completions» con herramientas: servidores locales (Ollama, LM
 * Studio, vLLM, llama.cpp) y pasarelas que reúnen muchos modelos. No manda el texto de a poco: la respuesta llega entera.
 */
export declare function crearConectorCompatibleOpenAI(opciones: OpcionesCompatibleOpenAI): ConectorDeAgente;
