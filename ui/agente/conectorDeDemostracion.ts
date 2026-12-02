import type { ConectorDeAgente, LlamadaAHerramienta, MensajeDeAgente, RespuestaDelAgente } from '../../modelo/agente.js'

/**
 * Un conector de mentira, para las stories: no usa ningún servicio. Ante cualquier pedido, hace siempre lo mismo, de a un paso
 * por vez y con pausas, para ver cómo el agente trabaja sobre el lienzo: lee el flujo, busca un efecto, mete una función después
 * del inicio, acomoda, verifica y cuenta qué hizo.
 */
export function crearConectorDeDemostracion(pausa = 700): ConectorDeAgente {
  let n = 0
  const llamada = (nombre: string, entrada: Record<string, unknown> = {}): LlamadaAHerramienta => ({ id: `demo-${++n}`, nombre, entrada })
  return {
    nombre: 'Demostración',
    async responder({ mensajes, alEscribir, senal }): Promise<RespuestaDelAgente> {
      const esperar = (ms: number) =>
        new Promise<void>((listo, fallo) => {
          const t = setTimeout(listo, ms)
          senal?.addEventListener('abort', () => (clearTimeout(t), fallo(new DOMException('Cortado', 'AbortError'))), { once: true })
        })
      const escribir = async (texto: string) => {
        for (const palabra of texto.split(/(?<= )/)) {
          await esperar(35)
          alEscribir?.(palabra)
        }
        return texto
      }
      // En qué paso va: cuántas tandas de resultados hubo desde el último mensaje de la persona.
      const desde = mensajes.map((m) => m.rol).lastIndexOf('persona')
      const tandas = mensajes.slice(desde).filter((m): m is Extract<MensajeDeAgente, { rol: 'resultados' }> => m.rol === 'resultados')
      const resultado = (i: number) => {
        try {
          return JSON.parse(tandas[i]?.resultados[0]?.contenido ?? 'null') as unknown
        } catch {
          return null
        }
      }
      await esperar(pausa)
      switch (tandas.length) {
        case 0:
          return { texto: await escribir('Miro primero cómo está el flujo. '), llamadas: [llamada('leer_flujo')], fin: 'herramientas' }
        case 1:
          return { texto: await escribir('Busco qué puede hacer el sistema por su cuenta. '), llamadas: [llamada('capacidades_listar')], fin: 'herramientas' }
        case 2: {
          const efectos = (resultado(1) as { id: string; tipo: string }[] | null)?.filter((c) => c.tipo === 'efecto') ?? []
          return {
            texto: await escribir('Agrego una función que avisa, justo después del inicio. '),
            llamadas: [llamada('agregar_nodo', { id: 'avisar', type: 'funcion', data: { nombre: 'Avisar que empezó', ...(efectos[0] && { capacidad: efectos[0].id }) } })],
            fin: 'herramientas',
          }
        }
        case 3: {
          const flujo = resultado(0) as { nodos: { id: string; type: string; data: { variante?: string } }[]; flechas: { desde: string; hacia: string }[] } | null
          const inicio = flujo?.nodos.find((x) => x.type === 'evento' && x.data.variante === 'inicio')
          const siguiente = flujo?.flechas.find((f) => f.desde === inicio?.id)?.hacia
          if (!inicio || !siguiente) return { texto: await escribir('No encontré un inicio con algo a continuación: dejo la función suelta para que la conectes vos.'), llamadas: [], fin: 'listo' }
          return { texto: await escribir('La conecto entre el inicio y lo que seguía. '), llamadas: [llamada('unir', { desde: inicio.id, hacia: 'avisar' }), llamada('unir', { desde: 'avisar', hacia: siguiente })], fin: 'herramientas' }
        }
        case 4:
          return { texto: await escribir('Acomodo y verifico. '), llamadas: [llamada('acomodar'), llamada('verificar'), llamada('enfocar', { nodos: ['avisar'] })], fin: 'herramientas' }
        default:
          return { texto: await escribir('Listo: agregué «Avisar que empezó» después del inicio y lo dejé conectado. Revisalo en el inspector; guardar y publicar quedan para vos.'), llamadas: [], fin: 'listo' }
      }
    },
  }
}
