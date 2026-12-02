import { ReactFlowProvider, type Node } from '@xyflow/react'
import { useMemo, useState } from 'react'
import { rolParaAcomodar, type NodoGuardado } from '../../modelo/nodos.js'
import type { ConectorDeAgente } from '../../modelo/agente.js'
import { PanelDeAgente, type ServicioDeAgente } from '../agente/PanelDeAgente'
import { Lienzo, type LienzoProps } from '../canvas/Lienzo'
import { AcomodarCuando } from '../canvas/useAcomodar'
import { Configuracion } from '../configuracion/Configuracion'
import { usePreferencias } from '../configuracion/preferencias'
import type { ContratoDeSubflujo, TipoDeFlujo } from '../flujos/almacen'
import { BarraLateral } from '../inspector/BarraLateral'
import { TarjetaFlotante } from '../inspector/TarjetaFlotante'
import { TIPOS_DE_FLECHA, TIPOS_DE_NODO, type NodoDeFlujo } from '../nodos'
import { ContextoEstiloDeDecision, ContextoEstiloDeEspera, ContextoFormaDeVuelta } from '../nodos/estilo'
import { PanelDePrueba, type RegistroDePrueba } from '../prueba/PanelDePrueba'
import type { Ejecutor } from '../prueba/recorrido'
import { ContextoDelEditor, type Capacidad } from './contexto'
import './editor.css'
import { Paleta } from './Paleta'

export type EditorProps = Omit<LienzoProps<NodoDeFlujo>, 'nodeTypes' | 'edgeTypes' | 'botones' | 'orientacion' | 'acomodo'> & {
  /** Las capacidades del registro, para elegir qué hace cada función. */
  capacidades: readonly Capacidad[]
  /** Los subflujos publicados que se pueden usar. */
  subflujos?: readonly ContratoDeSubflujo[]
  /** El tipo del flujo que se edita. Por defecto, maestro. */
  tipo?: TipoDeFlujo
  /** Abre otro flujo (el subflujo de un nodo). Sin esta función, no se ofrece. */
  onAbrirFlujo?: (id: string) => void
  /**
   * Para «Probar»: quién resuelve cada nodo y los registros para elegir como entrada. Sin ejecutor, la prueba es un ensayo manual:
   * no ejecuta nada y la persona elige por dónde sigue en cada decisión.
   */
  prueba?: { ejecutor?: Ejecutor; registros?: readonly RegistroDePrueba[] }
  /**
   * El modo agente: un chat con un servicio de IA que trabaja sobre el flujo del lienzo. `conectores` son los ya armados (por
   * ejemplo, el del servidor del sistema); `servicios`, a los que la persona se conecta desde el panel con sus datos (hay de
   * fábrica en `ts-workflow-app/conectores`). Sin esta prop, no se ofrece.
   */
  agente?: { conectores?: readonly ConectorDeAgente[]; servicios?: readonly ServicioDeAgente[] }
  /** Por defecto, claro. */
  tema?: 'claro' | 'oscuro'
}

const SIN_SUBFLUJOS: readonly ContratoDeSubflujo[] = []

const rolDeNodo = (n: Node) => rolParaAcomodar(n as NodoGuardado)

/**
 * La app armada: el lienzo con los nodos y la paleta para agregarlos, el inspector donde la persona lo prefiera, el panel de prueba
 * y la configuración. Ocupa el alto y el ancho de su contenedor, que tiene que tener tamaño.
 */
export function Editor({ capacidades, subflujos = SIN_SUBFLUJOS, tipo = 'maestro', onAbrirFlujo, prueba, agente, tema = 'claro', children, ...lienzo }: EditorProps) {
  const [preferencias, cambiarPreferencias] = usePreferencias()
  const [configurando, setConfigurando] = useState(false)
  // El panel que ocupa el costado del lienzo, en lugar de la barra del inspector.
  const [panel, setPanel] = useState<'prueba' | 'agente' | null>(null)
  const [acomodos, setAcomodos] = useState(0)
  const acomodo = useMemo(() => ({ entradas: preferencias.entradas, rolDeNodo }), [preferencias.entradas])
  const datos = useMemo(() => ({ capacidades, subflujos, tipo, onAbrirFlujo }), [capacidades, subflujos, tipo, onAbrirFlujo])
  return (
    <ContextoDelEditor.Provider value={datos}>
      <ContextoEstiloDeDecision.Provider value={preferencias.decision}>
      <ContextoEstiloDeEspera.Provider value={preferencias.espera}>
      <ContextoFormaDeVuelta.Provider value={preferencias.vuelta}>
      {/* El proveedor arranca ya con los nodos y las flechas: lo que mira el lienzo los ve desde el primer dibujo. */}
      <ReactFlowProvider initialNodes={lienzo.defaultNodes} initialEdges={lienzo.defaultEdges}>
        <div className="wf-editor">
          <div className="wf-editor-lienzo">
            <Lienzo<NodoDeFlujo>
              // Un flujo grande tiene que poder verse entero: el mínimo de fábrica (50%) no alcanza.
              minZoom={0.1}
              {...lienzo}
              nodeTypes={TIPOS_DE_NODO}
              edgeTypes={TIPOS_DE_FLECHA}
              orientacion={preferencias.orientacion}
              acomodo={acomodo}
              colorMode={tema === 'oscuro' ? 'dark' : 'light'}
              botones={
                <>
                  {agente && (
                    <button type="button" onClick={() => setPanel(panel === 'agente' ? null : 'agente')} aria-pressed={panel === 'agente'}>
                      Agente
                    </button>
                  )}
                  <button type="button" onClick={() => setPanel(panel === 'prueba' ? null : 'prueba')} aria-pressed={panel === 'prueba'}>
                    Probar
                  </button>
                  <button type="button" onClick={() => setConfigurando(true)}>
                    Configuración
                  </button>
                </>
              }
            >
              <Paleta />
              <AcomodarCuando clave={acomodos} />
              {preferencias.inspector === 'tarjeta' && <TarjetaFlotante />}
              {children}
            </Lienzo>
          </div>
          {/* Mientras se prueba o se trabaja con el agente, ese panel ocupa el lugar de la barra del inspector. */}
          {panel === 'prueba' ? (
            <PanelDePrueba ejecutor={prueba?.ejecutor} registros={prueba?.registros} onCerrar={() => setPanel(null)} />
          ) : (
            panel !== 'agente' && preferencias.inspector === 'barra' && <BarraLateral />
          )}
          {/* El panel del agente queda montado aunque se cierre: así no se pierde la conversación. */}
          {agente && (
            <div className="wf-editor-agente" hidden={panel !== 'agente'}>
              <PanelDeAgente conectores={agente.conectores} servicios={agente.servicios} onAcomodar={() => setAcomodos((n) => n + 1)} onCerrar={() => setPanel(null)} />
            </div>
          )}
        </div>
        <Configuracion abierta={configurando} onCerrar={() => setConfigurando(false)} preferencias={preferencias} onCambio={cambiarPreferencias} />
      </ReactFlowProvider>
      </ContextoFormaDeVuelta.Provider>
      </ContextoEstiloDeEspera.Provider>
      </ContextoEstiloDeDecision.Provider>
    </ContextoDelEditor.Provider>
  )
}
