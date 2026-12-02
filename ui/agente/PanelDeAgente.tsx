import { useReactFlow, type Edge } from '@xyflow/react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { CampoDeServicio, ServicioDeAgente } from '../../cliente/conectores/index.js'
import { turnoDelAgente, type ConectorDeAgente, type EfectoEnPantalla, type MensajeDeAgente } from '../../modelo/agente.js'
import type { ContenidoDeFlujo } from '../../modelo/flujo.js'
import { useEditor } from '../editor/contexto'
import { contenidoDe } from '../flujos/almacen'
import { Campo, Entrada, Lista } from '../formulario/Campo'
import type { NodoDeFlujo } from '../nodos'
import '../tema.css'
import './agente.css'

export type { CampoDeServicio, ServicioDeAgente }

export interface PanelDeAgenteProps {
  /** Conectores ya armados por quien monta la app (por ejemplo, el de su servidor). Aparecen primero y no piden datos. */
  conectores?: readonly ConectorDeAgente[]
  /** Servicios a los que la persona se puede conectar desde el panel, cargando sus datos (URL, modelo, clave). */
  servicios?: readonly ServicioDeAgente[]
  /** Pide acomodar el lienzo. */
  onAcomodar: () => void
  onCerrar: () => void
}

type Opcion = { tipo: 'conector'; conector: ConectorDeAgente } | { tipo: 'servicio'; servicio: ServicioDeAgente }

const nombreDe = (o: Opcion) => (o.tipo === 'conector' ? o.conector.nombre : o.servicio.nombre)

/** Lo que pasó con una llamada a herramienta, para mostrarlo debajo del mensaje del agente. */
type Hecho = { texto: string; error: boolean }

/**
 * El modo agente: un chat con un servicio de IA que trabaja sobre el flujo del lienzo mientras la persona mira. Cada herramienta
 * que usa cambia el lienzo en el momento. Antes de cada pedido se guarda cómo estaba, para deshacer lo que hizo el agente de una
 * vez. El agente no guarda ni publica. Va al lado del lienzo, adentro de su proveedor.
 */
export function PanelDeAgente({ conectores = [], servicios = [], onAcomodar, onCerrar }: PanelDeAgenteProps) {
  const { getNodes, getEdges, setNodes, setEdges, fitView } = useReactFlow<NodoDeFlujo>()
  const { capacidades, subflujos, tipo } = useEditor()
  const opciones: Opcion[] = [...conectores.map((conector) => ({ tipo: 'conector' as const, conector })), ...servicios.map((servicio) => ({ tipo: 'servicio' as const, servicio }))]

  const [elegida, setElegida] = useState(0)
  // Los datos de cada servicio viven solo en la memoria de esta pantalla: las claves no se guardan en ningún lado.
  const [valores, setValores] = useState<Record<string, Record<string, string>>>({})
  const [conectado, setConectado] = useState<ConectorDeAgente | null>(conectores[0] ?? null)
  const [mensajes, setMensajes] = useState<readonly MensajeDeAgente[]>([])
  const [escribiendo, setEscribiendo] = useState('')
  const [hechos, setHechos] = useState<Record<string, Hecho>>({})
  const [pedido, setPedido] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState('')
  const [antes, setAntes] = useState<{ nodos: NodoDeFlujo[]; flechas: Edge[] } | null>(null)
  const corte = useRef<AbortController | null>(null)
  const fondo = useRef<HTMLDivElement>(null)

  // La charla baja sola a lo último que llegó. Se mueve su propio scroll, no el de la página.
  useEffect(() => {
    const charla = fondo.current?.parentElement
    if (charla) charla.scrollTop = charla.scrollHeight
  }, [mensajes, escribiendo, hechos])
  useEffect(() => () => corte.current?.abort(), [])

  const opcion = opciones[elegida]
  const datosDe = (s: ServicioDeAgente) => ({ ...Object.fromEntries(s.campos.map((c) => [c.clave, c.inicial ?? ''])), ...valores[s.id] })

  function conectar(e: FormEvent) {
    e.preventDefault()
    if (!opcion) return
    if (opcion.tipo === 'conector') return setConectado(opcion.conector)
    const datos = datosDe(opcion.servicio)
    const falta = opcion.servicio.campos.find((c) => !c.opcional && !datos[c.clave]?.trim())
    if (falta) return setError(`Falta «${falta.titulo}».`)
    try {
      setConectado(opcion.servicio.crear(datos))
      setError('')
    } catch (problema) {
      setError(problema instanceof Error ? problema.message : String(problema))
    }
  }

  /** Pone en el lienzo lo que dejó el agente, sin perder lo que es solo de la pantalla (selección, medidas) de los nodos que siguen. */
  function aplicar(contenido: ContenidoDeFlujo, efecto?: EfectoEnPantalla) {
    setNodes((viejos) => {
      const porId = new Map(viejos.map((n) => [n.id, n]))
      return contenido.nodos.map((n) => {
        const viejo = porId.get(n.id)
        return (viejo ? { ...viejo, type: n.type, data: n.data } : { ...n, selected: false }) as NodoDeFlujo
      })
    })
    setEdges((viejas) => {
      const porId = new Map(viejas.map((f) => [f.id, f]))
      return contenido.flechas.map((f) => porId.get(f.id) ?? { ...f })
    })
    if (efecto?.tipo === 'acomodar') onAcomodar()
    if (efecto?.tipo === 'enfocar') {
      const ids = new Set(efecto.nodos)
      setNodes((nodos) => nodos.map((n) => ({ ...n, selected: ids.has(n.id) })))
      requestAnimationFrame(() => void fitView({ nodes: efecto.nodos.map((id) => ({ id })), duration: 300, maxZoom: 1.2 }))
    }
  }

  async function enviar() {
    const texto = pedido.trim()
    if (!texto || !conectado || trabajando) return
    const conversacion: MensajeDeAgente[] = [...mensajes, { rol: 'persona', texto }]
    setPedido('')
    setError('')
    setMensajes(conversacion)
    setAntes({ nodos: getNodes(), flechas: getEdges() })
    setTrabajando(true)
    corte.current = new AbortController()
    try {
      const final = await turnoDelAgente({
        conector: conectado,
        mensajes: conversacion,
        contexto: { capacidades, subflujos, tipo },
        leer: () => contenidoDe(getNodes(), getEdges()),
        aplicar,
        alCambiar: (todos, parcial) => {
          setMensajes([...todos])
          setEscribiendo(parcial)
        },
        alHacer: (llamada, hecho, mal) => setHechos((h) => ({ ...h, [llamada.id]: { texto: hecho, error: mal } })),
        senal: corte.current.signal,
      })
      setMensajes(final)
    } catch (problema) {
      if (!corte.current?.signal.aborted) setError(problema instanceof Error ? problema.message : String(problema))
    } finally {
      setEscribiendo('')
      setTrabajando(false)
      corte.current = null
    }
  }

  function deshacer() {
    if (!antes) return
    setNodes(antes.nodos)
    setEdges(antes.flechas)
    setAntes(null)
  }

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void enviar()
    }
  }

  return (
    <aside className="wf-agente" aria-label="Agente">
      <header>
        <h2>Agente</h2>
        <button type="button" className="wf-agente-boton" onClick={onCerrar}>
          Cerrar
        </button>
      </header>

      <details className="wf-agente-conexion" open={!conectado}>
        <summary>{conectado ? `Conectado a ${conectado.nombre}` : 'Conectar un servicio'}</summary>
        <form onSubmit={conectar} className="wf-agente-sector">
          {opciones.length === 0 && <p className="wf-agente-nota">No hay servicios para conectar: quien monta la app tiene que pasar conectores o servicios.</p>}
          {opciones.length > 1 && (
            <Campo etiqueta="Servicio">
              {(id) => (
                <Lista id={id} value={elegida} onChange={(e) => setElegida(Number(e.target.value))}>
                  {opciones.map((o, i) => (
                    <option key={i} value={i}>
                      {nombreDe(o)}
                    </option>
                  ))}
                </Lista>
              )}
            </Campo>
          )}
          {opcion?.tipo === 'servicio' && (
            <>
              {opcion.servicio.detalle && <p className="wf-agente-nota">{opcion.servicio.detalle}</p>}
              {opcion.servicio.campos.map((c) => (
                <Campo key={c.clave} etiqueta={c.opcional ? `${c.titulo} (opcional)` : c.titulo} ayuda={c.ayuda}>
                  {(id) => (
                    <Entrada
                      id={id}
                      type={c.tipo === 'secreto' ? 'password' : 'text'}
                      autoComplete="off"
                      value={datosDe(opcion.servicio)[c.clave] ?? ''}
                      onChange={(e) => setValores((v) => ({ ...v, [opcion.servicio.id]: { ...v[opcion.servicio.id], [c.clave]: e.target.value } }))}
                    />
                  )}
                </Campo>
              ))}
            </>
          )}
          {opcion && (
            <button type="submit" className="wf-agente-boton wf-agente-principal">
              Conectar
            </button>
          )}
        </form>
      </details>

      <div className="wf-agente-charla" aria-live="polite">
        {mensajes.length === 0 && <p className="wf-agente-nota">Pedile al agente que arme o cambie el flujo. Lo vas a ver trabajar en el lienzo. No guarda ni publica: eso queda para vos.</p>}
        {mensajes.map((m, i) =>
          m.rol === 'persona' ? (
            <p key={i} className="wf-agente-persona">
              {m.texto}
            </p>
          ) : m.rol === 'agente' ? (
            <div key={i} className="wf-agente-respuesta">
              {m.texto && <p>{m.texto}</p>}
              {m.llamadas.length > 0 && (
                <ul className="wf-agente-hechos">
                  {m.llamadas.map((l) => {
                    const hecho = hechos[l.id]
                    return (
                      <li key={l.id} className={hecho?.error ? 'wf-agente-hecho-mal' : undefined} title={hecho?.error ? hecho.texto : undefined}>
                        {hecho ? (hecho.error ? `No pudo: ${l.nombre}` : hecho.texto || l.nombre) : `${l.nombre}…`}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : null,
        )}
        {escribiendo && (
          <div className="wf-agente-respuesta">
            <p>{escribiendo}</p>
          </div>
        )}
        {trabajando && !escribiendo && <p className="wf-agente-nota">Trabajando…</p>}
        {error && <p className="wf-agente-error">{error}</p>}
        <div ref={fondo} />
      </div>

      <form
        className="wf-agente-pedido"
        onSubmit={(e) => {
          e.preventDefault()
          void enviar()
        }}
      >
        <textarea
          aria-label="Pedido al agente"
          rows={3}
          placeholder={conectado ? 'Ej.: agregá una espera de aprobación antes del cierre' : 'Primero conectá un servicio'}
          value={pedido}
          disabled={!conectado}
          onChange={(e) => setPedido(e.target.value)}
          onKeyDown={alTeclear}
        />
        <div className="wf-agente-controles">
          {antes && !trabajando && (
            <button type="button" className="wf-agente-boton" onClick={deshacer} title="Deja el lienzo como estaba antes del último pedido">
              Deshacer lo del agente
            </button>
          )}
          {trabajando ? (
            <button type="button" className="wf-agente-boton" onClick={() => corte.current?.abort()}>
              Parar
            </button>
          ) : (
            <button type="submit" className="wf-agente-boton wf-agente-principal" disabled={!conectado || !pedido.trim()}>
              Enviar
            </button>
          )}
        </div>
      </form>
    </aside>
  )
}
