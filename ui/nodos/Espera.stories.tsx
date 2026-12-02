import type { Meta, StoryObj } from '@storybook/react-vite'
import { Panel, type Edge } from '@xyflow/react'
import { Lienzo } from '../canvas/Lienzo'
import type { Orientacion } from '../canvas/orientacion'
import { AcomodarAlAbrir } from '../canvas/useAcomodar'
import { ContextoEstiloDeDecision, ContextoEstiloDeEspera, type EstiloDeEspera } from './estilo'
import { TIPOS_DE_FLECHA, TIPOS_DE_NODO, type NodoDeFlujo } from './index'

/**
 * Propuestas para dibujar la espera y la interrupción como tarjeta, sin transparencia. Cada una muestra el mismo pedacito de flujo:
 * una espera con tres eventos, una interrupción que desvía y otra que no (borde punteado). «Lado a lado» las muestra juntas. La que
 * se elija queda en Configuración → «Cómo se dibujan las esperas e interrupciones».
 */

const en = { position: { x: 0, y: 0 } }
const NODOS: NodoDeFlujo[] = [
  { id: 'inicio', type: 'evento', ...en, data: { variante: 'inicio', nombre: 'Llegó un pedido' } },
  { id: 'espera', type: 'evento', ...en, data: { variante: 'espera', nombre: 'Esperando la respuesta', eventos: [{ id: 'aprobo', nombre: 'aprobó' }, { id: 'rechazo', nombre: 'rechazó' }, { id: 'vencio', nombre: 'pasaron 3 días' }] } },
  { id: 'avisar', type: 'funcion', ...en, data: { nombre: 'Avisar al responsable', capacidad: 'avisos.enviar' } },
  { id: 'aprobado', type: 'evento', ...en, data: { variante: 'fin', nombre: 'Aprobado' } },
  { id: 'rechazado', type: 'evento', ...en, data: { variante: 'fin', nombre: 'Rechazado' } },
  { id: 'cancelar', type: 'evento', ...en, data: { variante: 'interrupcion', nombre: 'Cancelaron el pedido' } },
  { id: 'cancelado', type: 'evento', ...en, data: { variante: 'fin', nombre: 'Cancelado' } },
  { id: 'comentar', type: 'evento', ...en, data: { variante: 'interrupcion', nombre: 'Agregar un comentario', lateral: true } },
  { id: 'sigue', type: 'evento', ...en, data: { variante: 'fin', nombre: 'Sigue donde estaba' } },
]
const flecha = (source: string, target: string, sourceHandle = 'salida'): Edge => ({ id: `${source}-${sourceHandle}-${target}`, source, target, sourceHandle })
const FLECHAS: Edge[] = [
  flecha('inicio', 'espera'),
  flecha('espera', 'aprobado', 'aprobo'),
  flecha('espera', 'rechazado', 'rechazo'),
  flecha('espera', 'avisar', 'vencio'),
  flecha('avisar', 'espera'),
  flecha('cancelar', 'cancelado'),
  flecha('comentar', 'sigue'),
]

const TITULOS: Record<EstiloDeEspera, string> = {
  punto: 'A · Tarjeta con un punto (el dibujo)',
  filas: 'B · Tarjeta con filas',
  franja: 'C · Tarjeta compacta',
  circulo: 'Antes · Círculo suelto',
}

function Propuesta({ espera, orientacion }: { espera: EstiloDeEspera; orientacion: Orientacion }) {
  return (
    <ContextoEstiloDeEspera.Provider value={espera}>
      <ContextoEstiloDeDecision.Provider value="tarjeta">
        <Lienzo<NodoDeFlujo> nodeTypes={TIPOS_DE_NODO} edgeTypes={TIPOS_DE_FLECHA} orientacion={orientacion} defaultNodes={NODOS} defaultEdges={FLECHAS} fitView minZoom={0.1}>
          <AcomodarAlAbrir />
          <Panel position="top-left" style={{ padding: '6px 10px', borderRadius: 8, background: 'var(--wf-tarjeta)', boxShadow: 'var(--wf-sombra)', fontSize: 13, fontWeight: 600 }}>
            {TITULOS[espera]}
          </Panel>
        </Lienzo>
      </ContextoEstiloDeDecision.Provider>
    </ContextoEstiloDeEspera.Provider>
  )
}

const meta = {
  title: 'Nodos/Espera: propuestas',
  component: Propuesta,
  args: { espera: 'franja', orientacion: 'horizontal' },
  argTypes: {
    espera: { control: 'inline-radio', options: ['punto', 'filas', 'franja', 'circulo'] },
    orientacion: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Propuesta>

export default meta

type Story = StoryObj<typeof meta>

/** El dibujo a mano: el nombre arriba, el círculo adentro y un solo punto en el borde; cada flecha lleva el nombre de su evento. */
export const ConUnPunto: Story = { name: 'A · Tarjeta con un punto (el dibujo)', args: { espera: 'punto' } }

/** Una fila por evento al lado del círculo, cada una con su punto: no hace falta rotular las flechas. */
export const ConFilas: Story = { name: 'B · Tarjeta con filas', args: { espera: 'filas' } }

/** La más chica: el círculo va en la franja, junto al nombre, y los eventos en filas debajo. */
export const Compacta: Story = { name: 'C · Tarjeta compacta (por defecto)', args: { espera: 'franja' } }

/** Como era hasta ahora, para comparar. */
export const Circulo: Story = { name: 'Antes · Círculo suelto', args: { espera: 'circulo' } }

/** Las cuatro juntas, en una grilla de dos por dos. */
export const LadoALado: Story = {
  name: 'Lado a lado',
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 8, height: '100%', background: 'var(--wf-borde)' }}>
      {(['punto', 'filas', 'franja', 'circulo'] as const).map((espera) => (
        <div key={espera} style={{ minHeight: 0 }}>
          <Propuesta {...args} espera={espera} />
        </div>
      ))}
    </div>
  ),
}
