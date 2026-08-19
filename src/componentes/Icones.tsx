/* Ícones em SVG inline: zero dependência e sem custo de download. */
type P = { className?: string; tamanho?: number }

const base = (d: string) =>
  function Icone({ className = '', tamanho = 20 }: P) {
    return (
      <svg
        width={tamanho}
        height={tamanho}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
        focusable="false"
      >
        <path d={d} />
      </svg>
    )
  }

export const IconePainel = base('M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5M9.5 21v-6h5v6')
export const IconeDinheiro = base(
  'M12 2v20M17 5.5H9.8a3.3 3.3 0 0 0 0 6.5h4.4a3.3 3.3 0 0 1 0 6.5H6',
)
export const IconeOvo = base('M12 3c3.6 0 6.5 5 6.5 9a6.5 6.5 0 0 1-13 0c0-4 2.9-9 6.5-9Z')
export const IconeGrafico = base('M4 20V10M10 20V4M16 20v-7M22 20H2')
export const IconeMais = base('M12 5v14M5 12h14')
export const IconeMenu = base('M4 7h16M4 12h16M4 17h16')
export const IconeGalinha = base(
  'M9 4a3 3 0 0 1 3 3v2l4 2-2 2 1 3-4 2H8a4 4 0 0 1-4-4v-3a5 5 0 0 1 5-5V4ZM7.5 7.5h.01',
)
export const IconeCaixa = base('M3 8.5 12 4l9 4.5v7L12 20l-9-4.5v-7ZM3 8.5 12 13l9-4.5M12 13v7')
export const IconePessoas = base(
  'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
)
export const IconeRemedio = base(
  'm10.5 3.5-7 7a5 5 0 0 0 7 7l7-7a5 5 0 0 0-7-7ZM7 7l7 7',
)
export const IconeRelatorio = base(
  'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM14 2v6h6M8 13h8M8 17h5',
)
export const IconeAjustes = base(
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z',
)
export const IconeCheck = base('m20 6-11 11-5-5')
export const IconeX = base('M18 6 6 18M6 6l12 12')
export const IconeLapis = base('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z')
export const IconeLixeira = base('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6')
export const IconeAlerta = base('M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z')
export const IconeRelogio = base('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2')
export const IconeVoltar = base('m15 18-6-6 6-6')
export const IconeSeta = base('m9 18 6-6-6-6')
export const IconeBaixar = base('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3')
export const IconeSair = base('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9')
export const IconeFiltro = base('M22 3H2l8 9.5V19l4 2v-8.5L22 3Z')
export const IconeBusca = base('M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3')
export const IconeAtualizar = base('M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5')
export const IconeCalendario = base('M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z')
export const IconeRepetir = base('M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3')
export const IconeWhats = base(
  'M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3L3 21ZM8.8 8.2c.2-.5.4-.5.6-.5h.5c.2 0 .4 0 .6.5l.7 1.6c.1.3 0 .5-.1.7l-.4.5c-.2.2-.3.4-.1.7a6 6 0 0 0 2.7 2.4c.3.1.5.1.7-.1l.5-.6c.2-.2.4-.2.6-.1l1.6.8c.2.1.4.2.4.4v.4c0 .5-.5 1.3-1.4 1.5-1.6.3-3.6-.8-5.1-2.3-1.5-1.5-2.6-3.5-2.3-5.1.1-.5.4-.8.5-.8Z',
)
export const IconeCarrinho = base('M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 8H6M10 21h.01M18 21h.01')
