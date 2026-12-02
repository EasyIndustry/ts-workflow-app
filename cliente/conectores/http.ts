import type { ConectorDeAgente, PedidoAlAgente, RespuestaDelAgente } from '../../modelo/agente.js'

export interface OpcionesHttp {
  /** La URL del servidor del sistema que atiende al agente. */
  url: string
  /** Encabezados para el pedido (por ejemplo, la sesión de la persona). */
  encabezados?: Record<string, string>
  nombre?: string
}

/**
 * Un conector que le pasa cada pedido a un servidor del propio sistema: un POST con `{ sistema, mensajes, herramientas }` que
 * contesta una `RespuestaDelAgente` en JSON. El servidor elige el servicio de IA y guarda sus claves; la página nunca las ve. Es
 * la forma recomendada para producción.
 */
export function crearConectorHttp(opciones: OpcionesHttp): ConectorDeAgente {
  return {
    nombre: opciones.nombre ?? 'Servidor del sistema',
    async responder({ sistema, mensajes, herramientas, senal, alEscribir }: PedidoAlAgente): Promise<RespuestaDelAgente> {
      const respuesta = await fetch(opciones.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...opciones.encabezados },
        body: JSON.stringify({ sistema, mensajes, herramientas }),
        signal: senal,
      })
      if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`)
      const cuerpo = (await respuesta.json()) as Partial<RespuestaDelAgente>
      const llamadas = Array.isArray(cuerpo.llamadas) ? cuerpo.llamadas : []
      if (cuerpo.texto) alEscribir?.(cuerpo.texto)
      return { texto: cuerpo.texto ?? '', llamadas, fin: cuerpo.fin ?? (llamadas.length > 0 ? 'herramientas' : 'listo'), nativo: cuerpo.nativo }
    },
  }
}
