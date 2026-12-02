import type { ConectorDeAgente, MensajeDeAgente, PedidoAlAgente, RespuestaDelAgente } from '../../modelo/agente.js'

export interface OpcionesCompatibleOpenAI {
  /** La URL base del servicio, la que termina antes de `/chat/completions` (por ejemplo, `http://localhost:11434/v1`). */
  url: string
  modelo: string
  /** Si el servicio la pide. */
  clave?: string
  /** Un nombre para mostrar. Por defecto, el del modelo. */
  nombre?: string
}

type MensajeDeChat = Record<string, unknown>

function mensajesDeChat(sistema: string, mensajes: readonly MensajeDeAgente[]): MensajeDeChat[] {
  const salida: MensajeDeChat[] = [{ role: 'system', content: sistema }]
  for (const m of mensajes) {
    if (m.rol === 'persona') salida.push({ role: 'user', content: m.texto })
    else if (m.rol === 'agente')
      salida.push({
        role: 'assistant',
        content: m.texto || null,
        ...(m.llamadas.length > 0 && { tool_calls: m.llamadas.map((l) => ({ id: l.id, type: 'function', function: { name: l.nombre, arguments: JSON.stringify(l.entrada) } })) }),
      })
    else for (const r of m.resultados) salida.push({ role: 'tool', tool_call_id: r.id, content: r.error ? `ERROR: ${r.contenido}` : r.contenido })
  }
  return salida
}

function entradaDe(argumentos: unknown): Record<string, unknown> {
  if (typeof argumentos !== 'string') return typeof argumentos === 'object' && argumentos !== null ? (argumentos as Record<string, unknown>) : {}
  try {
    const valor: unknown = JSON.parse(argumentos)
    return typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {}
  } catch {
    // Una entrada que no es JSON llega vacía: la herramienta le contesta al agente qué falta.
    return {}
  }
}

/**
 * Un conector a cualquier servicio que hable el formato de «chat completions» con herramientas: servidores locales (Ollama, LM
 * Studio, vLLM, llama.cpp) y pasarelas que reúnen muchos modelos. No manda el texto de a poco: la respuesta llega entera.
 */
export function crearConectorCompatibleOpenAI(opciones: OpcionesCompatibleOpenAI): ConectorDeAgente {
  const base = opciones.url.replace(/\/+$/, '')
  return {
    nombre: opciones.nombre ?? opciones.modelo,
    async responder(pedido: PedidoAlAgente): Promise<RespuestaDelAgente> {
      const respuesta = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(opciones.clave && { authorization: `Bearer ${opciones.clave}` }) },
        body: JSON.stringify({
          model: opciones.modelo,
          messages: mensajesDeChat(pedido.sistema, pedido.mensajes),
          tools: pedido.herramientas.map((h) => ({ type: 'function', function: { name: h.nombre, description: h.descripcion, parameters: h.esquema } })),
        }),
        signal: pedido.senal,
      })
      if (!respuesta.ok) throw new Error(`El servicio respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`)
      const cuerpo = (await respuesta.json()) as { choices?: { message?: { content?: string | null; tool_calls?: { id?: string; function?: { name?: string; arguments?: unknown } }[] }; finish_reason?: string }[] }
      const eleccion = cuerpo.choices?.[0]
      const texto = eleccion?.message?.content ?? ''
      if (texto) pedido.alEscribir?.(texto)
      const llamadas = (eleccion?.message?.tool_calls ?? []).map((l, i) => ({ id: l.id ?? `llamada-${i}`, nombre: l.function?.name ?? '', entrada: entradaDe(l.function?.arguments) }))
      const fin = eleccion?.finish_reason === 'length' ? 'cortado' : eleccion?.finish_reason === 'content_filter' ? 'rechazo' : llamadas.length > 0 ? 'herramientas' : 'listo'
      return { texto, llamadas, fin }
    },
  }
}
