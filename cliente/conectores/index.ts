/**
 * Conectores de fábrica para el modo agente, y la lista de servicios que el panel ofrece para conectarse desde la pantalla. Quien
 * monta la app puede pasar los suyos.
 */
import type { ConectorDeAgente } from '../../modelo/agente.js'
import { crearConectorClaude } from './claude.js'
import { crearConectorCompatibleOpenAI } from './compatibleOpenAI.js'
import { crearConectorHttp } from './http.js'

export { crearConectorClaude, type OpcionesClaude } from './claude.js'
export { crearConectorCompatibleOpenAI, type OpcionesCompatibleOpenAI } from './compatibleOpenAI.js'
export { crearConectorHttp, type OpcionesHttp } from './http.js'

/** Un dato que pide un servicio para conectarse. Los de tipo `secreto` se muestran tapados y no se guardan en ningún lado. */
export interface CampoDeServicio {
  clave: string
  titulo: string
  tipo?: 'texto' | 'secreto'
  inicial?: string
  ayuda?: string
  opcional?: boolean
}

/** Un servicio al que el panel del agente se puede conectar: qué datos pide y cómo arma el conector con ellos. */
export interface ServicioDeAgente {
  id: string
  nombre: string
  detalle?: string
  campos: readonly CampoDeServicio[]
  crear(valores: Readonly<Record<string, string>>): ConectorDeAgente
}

export const SERVICIOS_DE_FABRICA: readonly ServicioDeAgente[] = [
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
]
