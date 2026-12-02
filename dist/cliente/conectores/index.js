import { crearConectorClaude } from './claude.js';
import { crearConectorCompatibleOpenAI } from './compatibleOpenAI.js';
import { crearConectorHttp } from './http.js';
export { crearConectorClaude } from './claude.js';
export { crearConectorCompatibleOpenAI } from './compatibleOpenAI.js';
export { crearConectorHttp } from './http.js';
export const SERVICIOS_DE_FABRICA = [
    {
        id: 'claude',
        nombre: 'Claude (API de Anthropic)',
        detalle: 'Con tu clave, directo desde el navegador. La clave queda solo en esta pestaña.',
        campos: [
            { clave: 'clave', titulo: 'Clave de la API', tipo: 'secreto' },
            { clave: 'modelo', titulo: 'Modelo', inicial: 'claude-opus-5-5' },
        ],
        crear: (v) => crearConectorClaude({ clave: v['clave'], modelo: v['modelo'] || undefined, enNavegador: true }),
    },
    {
        id: 'compatible',
        nombre: 'Compatible con OpenAI',
        detalle: 'Cualquier servicio con «chat completions» y herramientas: Ollama, LM Studio, vLLM, pasarelas de modelos.',
        campos: [
            { clave: 'url', titulo: 'URL base', inicial: 'http://localhost:11434/v1' },
            { clave: 'modelo', titulo: 'Modelo' },
            { clave: 'clave', titulo: 'Clave', tipo: 'secreto', opcional: true },
        ],
        crear: (v) => crearConectorCompatibleOpenAI({ url: v['url'] ?? '', modelo: v['modelo'] ?? '', clave: v['clave'] || undefined }),
    },
    {
        id: 'http',
        nombre: 'Servidor del sistema',
        detalle: 'Un endpoint propio que elige el servicio y guarda las claves. Lo recomendado para producción.',
        campos: [{ clave: 'url', titulo: 'URL' }],
        crear: (v) => crearConectorHttp({ url: v['url'] ?? '' }),
    },
];
