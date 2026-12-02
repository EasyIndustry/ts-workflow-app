import { createContext, createElement, useContext, useState, type ReactNode } from 'react'

/** Cómo quiere ver y usar la app cada persona. Se guarda en su navegador. */
export interface Preferencias {
  /** Dónde aparece el inspector al seleccionar un nodo. */
  inspector: 'barra' | 'tarjeta'
  /** Hacia dónde corre el flujo en el lienzo. */
  orientacion: 'vertical' | 'horizontal'
  /** Si el borrador se guarda solo mientras se edita o solo con el botón «Guardar». */
  guardado: 'automatico' | 'manual'
  /** Cómo se dibuja una decisión. */
  decision: 'peine' | 'tarjeta' | 'rombo'
  /** Cómo se dibujan las esperas y las interrupciones. */
  espera: 'punto' | 'filas' | 'franja' | 'circulo'
  /** Cómo se dibujan las flechas que vuelven hacia atrás. */
  vuelta: 'rodeo' | 'arco' | 'por-arriba' | 'curva'
  /** Dónde pone «Acomodar» las interrupciones. */
  entradas: 'primera-capa' | 'junto-al-destino' | 'carril'
}

export const PREFERENCIAS_DE_FABRICA: Preferencias = { inspector: 'barra', orientacion: 'vertical', guardado: 'automatico', decision: 'peine', espera: 'franja', vuelta: 'rodeo', entradas: 'carril' }

/**
 * Los ajustes que muestra la configuración. Sumar uno es agregar una entrada acá y su campo en `Preferencias`: la pantalla se arma
 * sola.
 */
export const AJUSTES: readonly { clave: keyof Preferencias; titulo: string; opciones: readonly { valor: string; nombre: string; detalle: string }[] }[] = [
  {
    clave: 'inspector',
    titulo: 'Inspector de nodos',
    opciones: [
      { valor: 'barra', nombre: 'Barra lateral', detalle: 'Aparece al costado y el lienzo le hace lugar.' },
      { valor: 'tarjeta', nombre: 'Tarjeta flotante', detalle: 'Aparece sobre el lienzo y se puede mover.' },
    ],
  },
  {
    clave: 'orientacion',
    titulo: 'Orientación del flujo',
    opciones: [
      { valor: 'vertical', nombre: 'Vertical', detalle: 'El flujo corre de arriba hacia abajo.' },
      { valor: 'horizontal', nombre: 'Horizontal', detalle: 'El flujo corre de izquierda a derecha.' },
    ],
  },
  {
    clave: 'decision',
    titulo: 'Cómo se dibujan las decisiones',
    opciones: [
      { valor: 'peine', nombre: 'Peine', detalle: 'El rombo, y de cada salida un tramo recto con su texto a lo largo. Crece con las ramas.' },
      { valor: 'tarjeta', nombre: 'Tarjeta', detalle: 'La pregunta y una fila por rama, como una tabla. La más compacta con muchas ramas.' },
      { valor: 'rombo', nombre: 'Rombo fijo', detalle: 'El rombo de tamaño fijo, con los textos al costado. Alcanza para dos o tres ramas.' },
    ],
  },
  {
    clave: 'espera',
    titulo: 'Cómo se dibujan las esperas e interrupciones',
    opciones: [
      { valor: 'franja', nombre: 'Tarjeta compacta', detalle: 'El círculo chico junto al nombre, arriba, y una fila por evento debajo.' },
      { valor: 'punto', nombre: 'Tarjeta con un punto', detalle: 'El nombre arriba y el círculo adentro. Todas las flechas salen de un punto y llevan el nombre de su evento.' },
      { valor: 'filas', nombre: 'Tarjeta con filas', detalle: 'El círculo a la izquierda y una fila por evento, cada una con su punto en el borde.' },
      { valor: 'circulo', nombre: 'Círculo suelto', detalle: 'El círculo de borde doble, con el nombre al lado y un tramo por evento.' },
    ],
  },
  {
    clave: 'vuelta',
    titulo: 'Las flechas que vuelven hacia atrás',
    opciones: [
      { valor: 'rodeo', nombre: 'Rodeo', detalle: 'Salen derecho, pasan por afuera de los nodos con líneas rectas y entran derecho.' },
      { valor: 'arco', nombre: 'Arco', detalle: 'Un arco amplio por arriba o por abajo de los nodos.' },
      { valor: 'por-arriba', nombre: 'Entran por arriba', detalle: 'Llegan al nodo por arriba (o por el costado), no por su entrada: se distinguen de lo que llega de frente.' },
      { valor: 'curva', nombre: 'Curva de fábrica', detalle: 'La curva de siempre: pasa por debajo de los nodos.' },
    ],
  },
  {
    clave: 'entradas',
    titulo: 'Al acomodar, las interrupciones',
    opciones: [
      { valor: 'carril', nombre: 'En un carril aparte', detalle: 'Van al costado del flujo, a la altura de adonde llevan. Las que no lo desvían van del otro lado.' },
      { valor: 'primera-capa', nombre: 'Junto al inicio', detalle: 'Todas en la primera capa, con el inicio. Con muchas, se apilan.' },
      { valor: 'junto-al-destino', nombre: 'Junto a su destino', detalle: 'El inicio queda solo al principio; cada interrupción va justo antes de adonde lleva.' },
    ],
  },
  {
    clave: 'guardado',
    titulo: 'Guardado del borrador',
    opciones: [
      { valor: 'automatico', nombre: 'Automático', detalle: 'Se guarda solo mientras editás. «Guardar» sigue estando para guardar ya.' },
      { valor: 'manual', nombre: 'Manual', detalle: 'Se guarda solo cuando apretás «Guardar».' },
    ],
  },
]

const CLAVE = 'wf.preferencias'

function leer(): Preferencias {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Record<string, unknown>
    const validas = Object.fromEntries(AJUSTES.filter((a) => a.opciones.some((o) => o.valor === guardadas[a.clave])).map((a) => [a.clave, guardadas[a.clave]]))
    return { ...PREFERENCIAS_DE_FABRICA, ...validas }
  } catch {
    // Sin almacenamiento, o con algo roto guardado: valen las de fábrica.
    return PREFERENCIAS_DE_FABRICA
  }
}

type Par = [Preferencias, (cambio: Partial<Preferencias>) => void]

function usePreferenciasPropias(): Par {
  const [preferencias, setPreferencias] = useState(leer)
  return [
    preferencias,
    (cambio) => {
      const nuevas = { ...preferencias, ...cambio }
      setPreferencias(nuevas)
      try {
        localStorage.setItem(CLAVE, JSON.stringify(nuevas))
      } catch {
        // No se pudo guardar: sigue valiendo en esta sesión.
      }
    },
  ]
}

const Contexto = createContext<Par | null>(null)

/** Comparte las mismas preferencias entre todo lo que tiene adentro: cambiarlas en un lugar vale en todos. */
export function ProveedorDePreferencias({ children }: { children: ReactNode }) {
  return createElement(Contexto.Provider, { value: usePreferenciasPropias() }, children)
}

/**
 * Las preferencias de la persona y cómo cambiarlas. Adentro de un `ProveedorDePreferencias` son las compartidas; afuera, cada pieza
 * tiene las suyas. Si el navegador no deja guardar, valen mientras la app esté abierta.
 */
export function usePreferencias(): Par {
  const propias = usePreferenciasPropias()
  return useContext(Contexto) ?? propias
}
