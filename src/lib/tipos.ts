export type Tipo = 'Receita' | 'Despesa'
export type StatusLote = 'Ativa' | 'Vendida' | 'Morta'
export type TipoMov = 'Entrada' | 'Saída'

export interface Lancamento {
  id: number
  data: string // AAAA-MM-DD
  tipo: Tipo
  categoria: string
  descricao: string | null
  cliente_id: number | null
  quantidade: number | null
  unidade: string | null
  valor_unitario: number | null
  valor_total: number
  forma_pagamento: string | null
  observacoes: string | null
  recebido: boolean
  data_recebimento: string | null
  created_at?: string
}

export interface Cliente {
  id: number
  nome: string
  telefone: string | null
  email: string | null
  endereco: string | null
  observacoes: string | null
}

export interface Lote {
  id: number
  nome: string
  raca: string | null
  quantidade: number
  data_entrada: string
  status: StatusLote
  custo_unitario: number | null
  observacoes: string | null
}

export interface Producao {
  id: number
  data: string
  quantidade: number
  lote_id: number | null
  observacoes: string | null
}

export interface EstoqueProduto {
  id: number
  nome: string
  categoria: string | null
  unidade: string
  estoque_minimo: number | null
}

export interface EstoqueSaldo extends EstoqueProduto {
  saldo: number
  custo_medio: number
}

export interface EstoqueMov {
  id: number
  produto_id: number
  data: string
  tipo: TipoMov
  quantidade: number
  custo_unitario: number | null
  lancamento_id: number | null
  observacoes: string | null
}

export interface Saude {
  id: number
  data: string
  tipo: string | null
  produto: string | null
  lote_id: number | null
  quantidade_aves: number | null
  custo: number | null
  proxima_aplicacao: string | null
  concluida: boolean
  observacoes: string | null
}

/** Estrutura do DRE. A ordem aqui é a ordem das linhas na tela. */
export const RECEITAS = ['Venda de ovos', 'Venda de galinhas/aves', 'Outras receitas'] as const

export const CUSTOS_VARIAVEIS = ['Ração', 'Embalagens/Bandejas', 'Transporte/Entrega'] as const

export const DESPESAS_FIXAS = [
  'Água/Luz',
  'Manutenção/Equipamentos',
  'Saúde/Vacinas/Vermífugo',
  'Impostos/Taxas',
  'Outras despesas',
] as const

export const INVESTIMENTOS = ['Compra de aves'] as const

export const CATEGORIAS_RECEITA: string[] = [...RECEITAS]
export const CATEGORIAS_DESPESA: string[] = [
  ...CUSTOS_VARIAVEIS,
  ...DESPESAS_FIXAS,
  ...INVESTIMENTOS,
]

export const UNIDADES = ['unidade', 'dúzia', 'ovo', 'kg', 'saco', 'caixa', 'litro']
export const FORMAS_PAGAMENTO = ['Dinheiro', 'Pix', 'Cartão', 'Boleto', 'Transferência']
export const CATEGORIAS_ESTOQUE = ['Ração', 'Embalagens', 'Medicamentos', 'Equipamentos', 'Outros']
export const TIPOS_SAUDE = [
  'Vacina',
  'Vermífugo',
  'Antibiótico',
  'Vitamina',
  'Consulta veterinária',
  'Desinfecção',
  'Outros',
]

export const MESES_CURTO = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
]
export const MESES_LONGO = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
