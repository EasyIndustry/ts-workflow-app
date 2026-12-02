import Anthropic from '@anthropic-ai/sdk';
const NOMBRE = 'Claude';
/** La conversación, en la forma de la API de Claude. La respuesta de Claude se devuelve tal cual vino (`nativo`). */
function mensajesDeClaude(mensajes) {
    return mensajes.map((m) => {
        switch (m.rol) {
            case 'persona':
                return { role: 'user', content: m.texto };
            case 'agente':
                if (m.conector === NOMBRE && Array.isArray(m.nativo))
                    return { role: 'assistant', content: m.nativo };
                return {
                    role: 'assistant',
                    content: [
                        ...(m.texto ? [{ type: 'text', text: m.texto }] : []),
                        ...m.llamadas.map((l) => ({ type: 'tool_use', id: l.id, name: l.nombre, input: l.entrada })),
                    ],
                };
            case 'resultados':
                return { role: 'user', content: m.resultados.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.contenido, ...(r.error && { is_error: true }) })) };
        }
    });
}
/**
 * Un conector a Claude, con el SDK oficial. Manda el texto de a poco (`alEscribir`) y, si el modelo declina, el servicio prueba con
 * otro modelo por su cuenta (`fallbacks: "default"`).
 */
export function crearConectorClaude(opciones = {}) {
    const cliente = new Anthropic({
        ...(opciones.clave && { apiKey: opciones.clave }),
        ...(opciones.url && { baseURL: opciones.url }),
        ...(opciones.enNavegador && { dangerouslyAllowBrowser: true }),
    });
    return {
        nombre: NOMBRE,
        async responder(pedido) {
            const stream = cliente.beta.messages.stream({
                model: opciones.modelo ?? 'claude-opus-5-5',
                max_tokens: 64000,
                betas: ['server-side-fallback-2026-07-01'],
                fallbacks: 'default',
                output_config: { effort: opciones.esfuerzo ?? 'medium' },
                system: pedido.sistema,
                messages: mensajesDeClaude(pedido.mensajes),
                tools: pedido.herramientas.map((h) => ({
                    name: h.nombre,
                    description: h.descripcion,
                    input_schema: h.esquema,
                    // El texto de entrada llega de a poco; la app revisa cada entrada antes de usarla.
                    eager_input_streaming: true,
                })),
            }, { signal: pedido.senal });
            for await (const evento of stream) {
                if (evento.type === 'content_block_delta' && evento.delta.type === 'text_delta')
                    pedido.alEscribir?.(evento.delta.text);
            }
            const mensaje = await stream.finalMessage();
            const texto = mensaje.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
            const llamadas = mensaje.content.flatMap((b) => (b.type === 'tool_use' ? [{ id: b.id, nombre: b.name, entrada: (b.input ?? {}) }] : []));
            const fin = mensaje.stop_reason === 'refusal' ? 'rechazo' : mensaje.stop_reason === 'max_tokens' ? 'cortado' : llamadas.length > 0 ? 'herramientas' : 'listo';
            return { texto, llamadas, fin, nativo: mensaje.content };
        },
    };
}
