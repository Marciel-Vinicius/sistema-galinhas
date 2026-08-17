import type { DRE, Regime } from './calculos'
import { MESES_CURTO } from './tipos'
import type {
  Cliente,
  EstoqueMov,
  EstoqueProduto,
  Lancamento,
  Lote,
  Producao,
  Saude,
} from './tipos'

/* §5.7 da análise: a versão antiga exportava o DRE já formatado como TEXTO
   ("R$ 1.234,56"), o que impedia qualquer soma no Excel. Aqui as células
   saem como NÚMERO com formato de moeda aplicado — dá para somar, filtrar
   e montar gráfico em cima. */

const MOEDA = 'R$ #,##0.00;[Red]-R$ #,##0.00'
const DATA = 'dd/mm/yyyy'

const CABECALHO = {
  font: { bold: true, color: { argb: 'FFF0F6FC' } },
  fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF21262D' } },
  alignment: { horizontal: 'center' as const, vertical: 'middle' as const },
}

async function carregarExcel() {
  const { default: ExcelJS } = await import('exceljs')
  return ExcelJS
}

function baixar(buffer: ArrayBuffer, nome: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/** DRE em planilha, com valores numéricos de verdade. */
export async function exportarDRE(dre: DRE, ano: number, regime: Regime) {
  const ExcelJS = await carregarExcel()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Controle de Galinhas'
  wb.created = new Date()

  const ws = wb.addWorksheet(`DRE ${ano}`, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 2 }],
  })

  ws.mergeCells(1, 1, 1, 14)
  const titulo = ws.getCell(1, 1)
  titulo.value = `DRE ${ano} — regime de ${regime === 'caixa' ? 'caixa' : 'competência'}`
  titulo.font = { bold: true, size: 13 }

  const cab = ws.addRow(['Conta', ...MESES_CURTO.map((m) => m.toUpperCase()), 'Total do ano'])
  cab.eachCell((c) => Object.assign(c, CABECALHO))
  cab.height = 20

  for (const linha of dre.linhas) {
    if (linha.nivel === 'grupo') {
      const r = ws.addRow([linha.conta])
      r.getCell(1).font = { bold: true }
      r.getCell(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFEDEFF2' },
      }
      continue
    }
    const r = ws.addRow([
      linha.nivel === 'item' ? `    ${linha.conta}` : linha.conta,
      ...linha.meses, // NÚMEROS, não texto
      linha.total,
    ])
    for (let c = 2; c <= 14; c++) r.getCell(c).numFmt = MOEDA
    if (linha.nivel !== 'item') r.font = { bold: true }
    if (linha.nivel === 'final') {
      r.eachCell((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FB' } }
      })
    }
  }

  ws.getColumn(1).width = 34
  for (let c = 2; c <= 14; c++) ws.getColumn(c).width = 14

  const buf = await wb.xlsx.writeBuffer()
  baixar(buf as ArrayBuffer, `DRE_${ano}_${regime}.xlsx`)
}

/** Backup completo: uma aba por tabela, tudo com tipo correto. */
export async function exportarTudo(dados: {
  lancamentos: Lancamento[]
  clientes: Cliente[]
  lotes: Lote[]
  producao: Producao[]
  produtos: EstoqueProduto[]
  movimentacoes: EstoqueMov[]
  saude: Saude[]
}) {
  const ExcelJS = await carregarExcel()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Controle de Galinhas'
  wb.created = new Date()

  const dt = (s: string | null) => (s ? new Date(`${s}T12:00:00`) : null)

  const aba = <T,>(
    nome: string,
    colunas: { header: string; key: string; width: number; fmt?: string }[],
    linhas: T[],
    mapear: (x: T) => unknown[],
  ) => {
    const ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = colunas.map((c) => ({ header: c.header, key: c.key, width: c.width }))
    ws.getRow(1).eachCell((c) => Object.assign(c, CABECALHO))
    for (const l of linhas) ws.addRow(mapear(l))
    colunas.forEach((c, i) => {
      if (c.fmt) ws.getColumn(i + 1).numFmt = c.fmt
    })
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } }
  }

  const nomeCliente = (id: number | null) =>
    id ? (dados.clientes.find((c) => c.id === id)?.nome ?? '') : ''

  aba(
    'Lançamentos',
    [
      { header: 'ID', key: 'id', width: 7 },
      { header: 'Data', key: 'data', width: 12, fmt: DATA },
      { header: 'Tipo', key: 'tipo', width: 10 },
      { header: 'Categoria', key: 'cat', width: 26 },
      { header: 'Descrição', key: 'desc', width: 30 },
      { header: 'Cliente', key: 'cli', width: 20 },
      { header: 'Quantidade', key: 'qtd', width: 12 },
      { header: 'Unidade', key: 'un', width: 11 },
      { header: 'Valor unitário', key: 'vu', width: 15, fmt: MOEDA },
      { header: 'Valor total', key: 'vt', width: 15, fmt: MOEDA },
      { header: 'Pagamento', key: 'pag', width: 15 },
      { header: 'Situação', key: 'sit', width: 14 },
      { header: 'Data recebimento', key: 'drec', width: 17, fmt: DATA },
      { header: 'Observações', key: 'obs', width: 30 },
    ],
    dados.lancamentos,
    (l) => [
      l.id,
      dt(l.data),
      l.tipo,
      l.categoria,
      l.descricao ?? '',
      nomeCliente(l.cliente_id),
      l.quantidade != null ? Number(l.quantidade) : null,
      l.unidade ?? '',
      l.valor_unitario != null ? Number(l.valor_unitario) : null,
      Number(l.valor_total),
      l.forma_pagamento ?? '',
      l.tipo === 'Despesa' ? 'Pago' : l.recebido ? 'Recebido' : 'A receber',
      dt(l.data_recebimento),
      l.observacoes ?? '',
    ],
  )

  aba(
    'Produção de ovos',
    [
      { header: 'Data', key: 'data', width: 12, fmt: DATA },
      { header: 'Ovos', key: 'q', width: 10 },
      { header: 'Dúzias', key: 'dz', width: 10, fmt: '#,##0.00' },
      { header: 'Observações', key: 'obs', width: 30 },
    ],
    [...dados.producao].sort((a, b) => a.data.localeCompare(b.data)),
    (p) => [dt(p.data), p.quantidade, p.quantidade / 12, p.observacoes ?? ''],
  )

  aba(
    'Plantel',
    [
      { header: 'ID', key: 'id', width: 7 },
      { header: 'Lote', key: 'n', width: 22 },
      { header: 'Raça', key: 'r', width: 18 },
      { header: 'Quantidade', key: 'q', width: 12 },
      { header: 'Entrada', key: 'd', width: 12, fmt: DATA },
      { header: 'Situação', key: 's', width: 12 },
      { header: 'Custo por ave', key: 'c', width: 15, fmt: MOEDA },
      { header: 'Observações', key: 'o', width: 30 },
    ],
    dados.lotes,
    (l) => [
      l.id,
      l.nome,
      l.raca ?? '',
      l.quantidade,
      dt(l.data_entrada),
      l.status,
      l.custo_unitario != null ? Number(l.custo_unitario) : null,
      l.observacoes ?? '',
    ],
  )

  aba(
    'Clientes',
    [
      { header: 'ID', key: 'id', width: 7 },
      { header: 'Nome', key: 'n', width: 26 },
      { header: 'Telefone', key: 't', width: 18 },
      { header: 'E-mail', key: 'e', width: 26 },
      { header: 'Endereço', key: 'en', width: 34 },
      { header: 'Observações', key: 'o', width: 30 },
    ],
    dados.clientes,
    (c) => [c.id, c.nome, c.telefone ?? '', c.email ?? '', c.endereco ?? '', c.observacoes ?? ''],
  )

  const nomeProduto = (id: number) => dados.produtos.find((p) => p.id === id)?.nome ?? ''
  aba(
    'Estoque',
    [
      { header: 'Data', key: 'd', width: 12, fmt: DATA },
      { header: 'Produto', key: 'p', width: 26 },
      { header: 'Movimento', key: 't', width: 12 },
      { header: 'Quantidade', key: 'q', width: 12 },
      { header: 'Custo unitário', key: 'c', width: 15, fmt: MOEDA },
      { header: 'Observações', key: 'o', width: 30 },
    ],
    dados.movimentacoes,
    (m) => [
      dt(m.data),
      nomeProduto(m.produto_id),
      m.tipo,
      Number(m.quantidade),
      m.custo_unitario != null ? Number(m.custo_unitario) : null,
      m.observacoes ?? '',
    ],
  )

  aba(
    'Saúde',
    [
      { header: 'Data', key: 'd', width: 12, fmt: DATA },
      { header: 'Tipo', key: 't', width: 18 },
      { header: 'Produto', key: 'p', width: 22 },
      { header: 'Aves', key: 'a', width: 9 },
      { header: 'Custo', key: 'c', width: 13, fmt: MOEDA },
      { header: 'Próxima aplicação', key: 'x', width: 18, fmt: DATA },
      { header: 'Concluída', key: 'k', width: 11 },
      { header: 'Observações', key: 'o', width: 30 },
    ],
    dados.saude,
    (s) => [
      dt(s.data),
      s.tipo ?? '',
      s.produto ?? '',
      s.quantidade_aves,
      s.custo != null ? Number(s.custo) : null,
      dt(s.proxima_aplicacao),
      s.concluida ? 'Sim' : 'Não',
      s.observacoes ?? '',
    ],
  )

  const hoje = new Date()
  const carimbo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(
    hoje.getDate(),
  ).padStart(2, '0')}`
  const buf = await wb.xlsx.writeBuffer()
  baixar(buf as ArrayBuffer, `backup_galinhas_${carimbo}.xlsx`)
}

/** Backup técnico em JSON — serve para restaurar o banco se precisar. */
export function exportarJSON(dados: unknown) {
  const hoje = new Date()
  const carimbo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(
    hoje.getDate(),
  ).padStart(2, '0')}`
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `backup_galinhas_${carimbo}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
