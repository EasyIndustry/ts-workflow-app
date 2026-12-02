import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ejecutarHerramienta, turnoDelAgente, HERRAMIENTAS_DEL_LIENZO } from '../dist/modelo/agente.js'

const contexto = { capacidades: [{ id: 'avisar', nombre: 'Avisar', tipo: 'efecto' }], subflujos: [], tipo: 'maestro' }
const vacio = () => ({
  nodos: [
    { id: 'inicio', type: 'evento', position: { x: 0, y: 0 }, data: { variante: 'inicio', nombre: 'Empieza' } },
    { id: 'fin', type: 'evento', position: { x: 0, y: 100 }, data: { variante: 'fin', nombre: 'Termina' } },
  ],
  flechas: [{ id: 'f', source: 'inicio', target: 'fin', sourceHandle: 'salida' }],
})

test('no hay herramienta para publicar ni para guardar', () => {
  assert.ok(!HERRAMIENTAS_DEL_LIENZO.some((h) => /publicar|guardar/.test(h.nombre)))
})

test('agregar, unir y quitar cambian el contenido sin tocar el original', () => {
  const original = vacio()
  const a = ejecutarHerramienta('agregar_nodo', { type: 'funcion', data: { nombre: 'Avisar al equipo', capacidad: 'avisar' } }, original, contexto)
  assert.equal(a.error, undefined)
  assert.equal(JSON.parse(a.resultado).id, 'avisar-al-equipo')
  assert.equal(original.nodos.length, 2)
  const u = ejecutarHerramienta('unir', { desde: 'inicio', hacia: 'avisar-al-equipo' }, a.contenido, contexto)
  // La salida del inicio tenía una flecha: se reemplaza.
  assert.deepEqual(u.contenido.flechas.map((f) => f.target), ['avisar-al-equipo'])
  const q = ejecutarHerramienta('quitar_nodo', { id: 'avisar-al-equipo' }, u.contenido, contexto)
  assert.equal(q.contenido.flechas.length, 0)
})

test('los errores vuelven como resultado, para que el agente corrija', () => {
  const r = ejecutarHerramienta('unir', { desde: 'fin', hacia: 'inicio' }, vacio(), contexto)
  assert.equal(r.error, true)
  assert.match(r.resultado, /no recibe flechas/)
  assert.equal(ejecutarHerramienta('agregar_nodo', { type: 'decision', data: { nombre: 'x' } }, vacio(), contexto).error, true)
})

test('un turno ejecuta las herramientas que pide el servicio y le devuelve los resultados', async () => {
  let contenido = vacio()
  const pedidos = []
  const conector = {
    nombre: 'falso',
    async responder(pedido) {
      pedidos.push(pedido)
      if (pedidos.length === 1) return { texto: '', llamadas: [{ id: '1', nombre: 'agregar_nodo', entrada: { id: 'a', type: 'funcion', data: { nombre: 'A', capacidad: 'avisar' } } }, { id: '2', nombre: 'acomodar', entrada: {} }], fin: 'herramientas' }
      return { texto: 'Listo.', llamadas: [], fin: 'listo' }
    },
  }
  const efectos = []
  const mensajes = await turnoDelAgente({ conector, mensajes: [{ rol: 'persona', texto: 'hacé algo' }], contexto, leer: () => contenido, aplicar: (c, e) => ((contenido = c), e && efectos.push(e.tipo)) })
  assert.equal(contenido.nodos.length, 3)
  assert.deepEqual(efectos, ['acomodar'])
  assert.deepEqual(mensajes.map((m) => m.rol), ['persona', 'agente', 'resultados', 'agente'])
  assert.match(pedidos[0].sistema, /no publicás/)
})

test('una respuesta cortada no ejecuta sus herramientas', async () => {
  let contenido = vacio()
  let vueltas = 0
  const conector = {
    nombre: 'falso',
    async responder() {
      vueltas++
      return vueltas === 1 ? { texto: '', llamadas: [{ id: '1', nombre: 'quitar_nodo', entrada: { id: 'fin' } }], fin: 'cortado' } : { texto: 'ok', llamadas: [], fin: 'listo' }
    },
  }
  const mensajes = await turnoDelAgente({ conector, mensajes: [{ rol: 'persona', texto: 'x' }], contexto, leer: () => contenido, aplicar: (c) => (contenido = c) })
  assert.equal(contenido.nodos.length, 2)
  assert.equal(mensajes[2].resultados[0].error, true)
})
