/**
 * Un conector que le pasa cada pedido a un servidor del propio sistema: un POST con `{ sistema, mensajes, herramientas }` que
 * contesta una `RespuestaDelAgente` en JSON. El servidor elige el servicio de IA y guarda sus claves; la página nunca las ve. Es
 * la forma recomendada para producción.
 */
export function crearConectorHttp(opciones) {
    return {
        nombre: opciones.nombre ?? 'Servidor del sistema',
        async responder({ sistema, mensajes, herramientas, senal, alEscribir }) {
            const respuesta = await fetch(opciones.url, {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...opciones.encabezados },
                body: JSON.stringify({ sistema, mensajes, herramientas }),
                signal: senal,
            });
            if (!respuesta.ok)
                throw new Error(`El servidor respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`);
            const cuerpo = (await respuesta.json());
            const llamadas = Array.isArray(cuerpo.llamadas) ? cuerpo.llamadas : [];
            if (cuerpo.texto)
                alEscribir?.(cuerpo.texto);
            return { texto: cuerpo.texto ?? '', llamadas, fin: cuerpo.fin ?? (llamadas.length > 0 ? 'herramientas' : 'listo'), nativo: cuerpo.nativo };
        },
    };
}
