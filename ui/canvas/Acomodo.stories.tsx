import type { Meta, StoryObj } from '@storybook/react-vite'
import { Panel, type Node } from '@xyflow/react'
import { rolParaAcomodar, type NodoGuardado } from '../../modelo/nodos.js'
import { FLECHAS_GRANDES, NODOS_GRANDES } from '../ejemploGrande'
import { TIPOS_DE_FLECHA, TIPOS_DE_NODO, type NodoDeFlujo } from '../nodos'
import { ContextoEstiloDeDecision, type EstiloDeDecision } from '../nodos/estilo'
import type { UbicacionDeEntradas } from './acomodo'
import { Lienzo } from './Lienzo'
import type { Orientacion } from './orientacion'
import { AcomodarAlAbrir } from './useAcomodar'

/**
 * Propuestas para acomodar las entradas (interrupciones) de un flujo grande. Con el acomodo de antes, el inicio y todas las
 * interrupciones van a la primera capa y se apilan en una sola columna. Cada story abre el «Flujo grande» ya acomodado con una
 * propuesta; «Lado a lado» muestra las tres juntas. La que se elija queda en Configuración → «Al acomodar, las interrupciones».
 */

const rolDeNodo = (n: Node) => rolParaAcomodar(n as NodoGuardado)

const TITULOS: Record<UbicacionDeEntradas, [string, string]> = {
  'primera-capa': ['A · Junto al inicio (como antes)', 'Todas las interrupciones en la primera capa, con el inicio: se apilan.'],
  'junto-al-destino': ['B · Junto a su destino', 'El inicio queda solo al principio; cada interrupción va justo antes del nodo al que lleva.'],
  carril: ['C · Carril aparte', 'Arriba (o a la izquierda), las que desvían, cada una a la altura de su destino; abajo, las que no desvían, con su fin.'],
}

function Propuesta({ entradas, orientacion, decision, compacta = false }: { entradas: UbicacionDeEntradas; orientacion: Orientacion; decision: EstiloDeDecision; compacta?: boolean }) {
  const [titulo, detalle] = TITULOS[entradas]
  return (
    <ContextoEstiloDeDecision.Provider value={decision}>
      <Lienzo<NodoDeFlujo>
        nodeTypes={TIPOS_DE_NODO}
        edgeTypes={TIPOS_DE_FLECHA}
        orientacion={orientacion}
        acomodo={{ entradas, rolDeNodo }}
        defaultNodes={NODOS_GRANDES}
        defaultEdges={FLECHAS_GRANDES}
        fitView
        minZoom={0.05}
      >
        <AcomodarAlAbrir />
        <Panel position="top-left" style={{ maxWidth: compacta ? 260 : 420, padding: '8px 12px', borderRadius: 8, background: 'var(--wf-tarjeta)', boxShadow: 'var(--wf-sombra)', fontSize: 13 }}>
          <strong>{titulo}</strong>
          <div style={{ color: 'var(--wf-tenue)', marginTop: 2 }}>{detalle}</div>
        </Panel>
      </Lienzo>
    </ContextoEstiloDeDecision.Provider>
  )
}

const meta = {
  title: 'Acomodo/Propuestas',
  component: Propuesta,
  args: { entradas: 'carril', orientacion: 'horizontal', decision: 'tarjeta' },
  argTypes: {
    entradas: { control: 'inline-radio', options: ['primera-capa', 'junto-al-destino', 'carril'] },
    orientacion: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
    decision: { control: 'inline-radio', options: ['peine', 'tarjeta', 'rombo'] },
    compacta: { table: { disable: true } },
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

/** Como se acomodaba hasta ahora: el inicio y las dieciséis interrupciones en la misma columna. */
export const JuntoAlInicio: Story = { name: 'A · Junto al inicio (como antes)', args: { entradas: 'primera-capa' } }

/** El inicio solo; cada interrupción justo antes de adonde lleva. Es el cambio más chico. */
export const JuntoAlDestino: Story = { name: 'B · Junto a su destino', args: { entradas: 'junto-al-destino' } }

/** El flujo principal limpio; las interrupciones en carriles al costado. */
export const Carril: Story = { name: 'C · Carril aparte (por defecto)', args: { entradas: 'carril' } }

/** La propuesta C en vertical: el carril de las que desvían va a la izquierda y el de las laterales, a la derecha. */
export const CarrilVertical: Story = { name: 'C · Carril aparte (vertical)', args: { entradas: 'carril', orientacion: 'vertical' } }

/** Las tres propuestas juntas, una al lado de la otra, con la misma orientación y el mismo estilo de decisión. */
export const LadoALado: Story = {
  name: 'Lado a lado',
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, height: '100%', background: 'var(--wf-borde)' }}>
      {(['primera-capa', 'junto-al-destino', 'carril'] as const).map((entradas) => (
        <div key={entradas} style={{ minHeight: 0 }}>
          <Propuesta {...args} entradas={entradas} compacta />
        </div>
      ))}
    </div>
  ),
}
