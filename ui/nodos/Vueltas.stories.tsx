import type { Meta, StoryObj } from '@storybook/react-vite'
import { Panel, type Edge } from '@xyflow/react'
import { Lienzo } from '../canvas/Lienzo'
import type { Orientacion } from '../canvas/orientacion'
import { AcomodarAlAbrir } from '../canvas/useAcomodar'
import { ContextoFormaDeVuelta, type FormaDeVuelta } from './estilo'
import { TIPOS_DE_FLECHA, TIPOS_DE_NODO, type NodoDeFlujo } from './index'

/**
 * Propuestas para las flechas que vuelven hacia atrás (los bucles). El ejemplo es una espera con cuatro eventos; cada uno hace algo
 * y vuelve a la misma espera. Con la curva de fábrica, las vueltas pasan por debajo de los nodos y dan un rulo en cada punta. La
 * forma elegida queda en Configuración → «Las flechas que vuelven hacia atrás».
 */

const en = { position: { x: 0, y: 0 } }
const ACCIONES = [
  ['aprobar', 'Aprobar presupuesto'],
  ['desaprobar', 'Desaprobar presupuesto'],
  ['anular', 'Anular ítems'],
  ['renovar', 'Renovar vigencia'],
] as const
const NODOS: NodoDeFlujo[] = [
  { id: 'inicio', type: 'evento', ...en, data: { variante: 'inicio', nombre: 'Se arma un presupuesto' } },
  { id: 'curso', type: 'evento', ...en, data: { variante: 'espera', nombre: 'Presupuesto en curso', eventos: ACCIONES.map(([id, nombre]) => ({ id, nombre })) } },
  ...ACCIONES.map(([id, nombre]): NodoDeFlujo => ({ id: `f-${id}`, type: 'funcion', ...en, data: { nombre, capacidad: `presupuestos.${id}` } })),
]
const FLECHAS: Edge[] = [
  { id: 'inicio-curso', source: 'inicio', target: 'curso', sourceHandle: 'salida' },
  ...ACCIONES.flatMap(([id]): Edge[] => [
    { id: `curso-${id}`, source: 'curso', target: `f-${id}`, sourceHandle: id },
    { id: `${id}-curso`, source: `f-${id}`, target: 'curso', sourceHandle: 'salida' },
  ]),
]

const TITULOS: Record<FormaDeVuelta, string> = {
  rodeo: 'A · Rodeo (por defecto)',
  arco: 'B · Arco',
  'por-arriba': 'C · Entran por arriba',
  curva: 'Antes · Curva de fábrica',
}

function Propuesta({ vuelta, orientacion, tema }: { vuelta: FormaDeVuelta; orientacion: Orientacion; tema: 'claro' | 'oscuro' }) {
  return (
    <ContextoFormaDeVuelta.Provider value={vuelta}>
      <div className={tema === 'oscuro' ? 'wf-raiz wf-tema-oscuro' : 'wf-raiz'} style={{ height: '100%' }}>
        <Lienzo<NodoDeFlujo> nodeTypes={TIPOS_DE_NODO} edgeTypes={TIPOS_DE_FLECHA} orientacion={orientacion} colorMode={tema === 'oscuro' ? 'dark' : 'light'} defaultNodes={NODOS} defaultEdges={FLECHAS} fitView fitViewOptions={{ padding: 0.3 }} minZoom={0.1}>
          <AcomodarAlAbrir />
          <Panel position="top-left" style={{ padding: '6px 10px', borderRadius: 8, background: 'var(--wf-tarjeta)', color: 'var(--wf-texto)', boxShadow: 'var(--wf-sombra)', fontSize: 13, fontWeight: 600 }}>
            {TITULOS[vuelta]}
          </Panel>
        </Lienzo>
      </div>
    </ContextoFormaDeVuelta.Provider>
  )
}

const meta = {
  title: 'Flechas/Vueltas: propuestas',
  component: Propuesta,
  args: { vuelta: 'rodeo', orientacion: 'horizontal', tema: 'oscuro' },
  argTypes: {
    vuelta: { control: 'inline-radio', options: ['rodeo', 'arco', 'por-arriba', 'curva'] },
    orientacion: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
    tema: { control: 'inline-radio', options: ['claro', 'oscuro'] },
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

/** Sale derecho, pasa por afuera de los dos nodos con líneas rectas y esquinas redondeadas, y entra derecho por la entrada. */
export const Rodeo: Story = { name: 'A · Rodeo (por defecto)' }

/** Un arco amplio por arriba o por abajo de los nodos, que entra por la entrada. */
export const Arco: Story = { name: 'B · Arco', args: { vuelta: 'arco' } }

/** Llega al nodo por arriba (en vertical, por el costado): las vueltas no se mezclan con lo que entra de frente. */
export const PorArriba: Story = { name: 'C · Entran por arriba', args: { vuelta: 'por-arriba' } }

/** Como era hasta ahora. */
export const Curva: Story = { name: 'Antes · Curva de fábrica', args: { vuelta: 'curva' } }

/** Las cuatro juntas. */
export const LadoALado: Story = {
  name: 'Lado a lado',
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 8, height: '100%', background: 'var(--wf-borde)' }}>
      {(['rodeo', 'arco', 'por-arriba', 'curva'] as const).map((vuelta) => (
        <div key={vuelta} style={{ minHeight: 0 }}>
          <Propuesta {...args} vuelta={vuelta} />
        </div>
      ))}
    </div>
  ),
}
