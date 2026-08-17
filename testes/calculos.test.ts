/* Testes dos cálculos contra os DADOS REAIS migrados do galinhas.db.
   Rodar:  npm test                                                          */
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  analiseDuzia,
  duziasDaVenda,
  janelaCusto,
  primeiraVendaOvos,
  serieDuziaMensal,
  montarDRE,
  ovosPorDia,
  resumoProducao,
  alertasSaude,
  pendenciasSaude,
  totais,
  aReceber,
  resumoMensal,
  categoriasForaDoDRE,
  custoPorDuzia,
  taxaPostura,
} from '../src/lib/calculos.ts'
import { duzias, dataBR, dinheiro, paraNumero, dataValida, diffDias } from '../src/lib/formato.ts'
import type { Lancamento, Producao, Saude } from '../src/lib/tipos.ts'

const lancamentos: Lancamento[] = JSON.parse(
  readFileSync(new URL('./dados-reais.json', import.meta.url), 'utf8'),
).map((l: Lancamento) => ({ ...l, valor_total: Number(l.valor_total) }))

let ok = 0
const t = (nome: string, fn: () => void) => {
  try {
    fn()
    ok++
    console.log(`  ok  ${nome}`)
  } catch (e) {
    console.error(`  FALHOU  ${nome}\n      ${(e as Error).message}`)
    process.exitCode = 1
  }
}
const rd = (n: number) => Math.round(n * 100) / 100

console.log('\n── Dados reais migrados ──────────────────────────────────────')

t('36 lançamentos migrados', () => assert.equal(lancamentos.length, 36))

t('totais batem com o banco antigo (R$ 292,00 / R$ 1.941,80)', () => {
  const tt = totais(lancamentos)
  assert.equal(rd(tt.receita), 292)
  assert.equal(rd(tt.despesa), 1941.8)
  assert.equal(rd(tt.saldo), -1649.8)
})

t('NENHUMA despesa fica pendente — despesa é paga no lançamento', () => {
  const despesasEmAberto = lancamentos.filter((l) => l.tipo === 'Despesa' && !l.recebido)
  assert.equal(despesasEmAberto.length, 0)
})

t('toda despesa tem data de pagamento igual à data do lançamento', () => {
  for (const l of lancamentos.filter((x) => x.tipo === 'Despesa')) {
    assert.equal(l.data_recebimento, l.data, `lançamento ${l.id}`)
  }
})

t('A Receber traz só receitas: 3 registros, R$ 52,00', () => {
  const p = aReceber(lancamentos)
  assert.equal(p.length, 3)
  assert.equal(rd(totais(p).receita), 52)
  assert.ok(p.every((l) => l.tipo === 'Receita'))
})

t('nenhuma categoria fica fora do DRE (lançamento 31 foi corrigido)', () => {
  assert.deepEqual(categoriasForaDoDRE(lancamentos), [])
})

console.log('\n── DRE ───────────────────────────────────────────────────────')

const dreC = montarDRE(lancamentos, 2026, 'competencia')
const dreK = montarDRE(lancamentos, 2026, 'caixa')

t('competência: receita bruta do ano = R$ 292,00', () =>
  assert.equal(rd(dreC.receitaBruta.reduce((a, b) => a + b, 0)), 292))

t('competência: resultado do ano = R$ -1.649,80', () =>
  assert.equal(rd(dreC.resultado.reduce((a, b) => a + b, 0)), -1649.8))

t('competência: agosto tem receita de R$ 116,00', () =>
  assert.equal(rd(dreC.receitaBruta[7]), 116))

t('caixa: as 3 receitas ainda não recebidas (R$ 52) NÃO entram', () => {
  const totalCaixa = dreK.receitaBruta.reduce((a, b) => a + b, 0)
  assert.equal(rd(totalCaixa), 292 - 52)
})

t('caixa: o dinheiro cai no mês em que foi recebido, não no da venda', () => {
  // 8 vendas foram recebidas em 20/07 (R$ 120) e o restante em 10/08.
  assert.equal(rd(dreK.receitaBruta[6]), 120) // julho: o que ENTROU em julho
  assert.equal(rd(dreC.receitaBruta[6]), 176) // julho: o que foi VENDIDO em julho
  assert.ok(dreK.receitaBruta[7] > 0) // agosto recebe o resto de julho
  // os dois regimes fecham no mesmo total, só mudam de mês
  assert.equal(
    rd(dreK.receitaBruta.reduce((a, b) => a + b, 0)) + 52,
    rd(dreC.receitaBruta.reduce((a, b) => a + b, 0)),
  )
})

t('caixa: despesas iguais em ambos os regimes (pagas na data)', () => {
  const dC = dreC.custoVariavel.concat(dreC.despesaFixa, dreC.investimento).reduce((a, b) => a + b, 0)
  const dK = dreK.custoVariavel.concat(dreK.despesaFixa, dreK.investimento).reduce((a, b) => a + b, 0)
  assert.equal(rd(dC), rd(dK))
})

t('compra de aves entra em investimento, não em custo variável', () => {
  assert.equal(rd(dreC.investimento[1]), 441) // fevereiro: as 21 poedeiras
  assert.equal(rd(dreC.custoVariavel[1]), 210) // ração de fevereiro: 26 + 33 + 151
  assert.equal(rd(dreC.despesaFixa[1]), 184.3) // manutenção 52 + água/luz 132,30
  // a compra das aves não polui a margem bruta
  assert.equal(rd(dreC.margem[1]), rd(dreC.receitaBruta[1] - 210))
})

t('margem bruta = receita - custo variável, mês a mês', () => {
  for (let m = 0; m < 12; m++) {
    assert.equal(rd(dreC.margem[m]), rd(dreC.receitaBruta[m] - dreC.custoVariavel[m]))
  }
})

t('resultado = operacional - investimento, mês a mês', () => {
  for (let m = 0; m < 12; m++) {
    assert.equal(rd(dreC.resultado[m]), rd(dreC.resultadoOperacional[m] - dreC.investimento[m]))
  }
})

t('soma das 12 colunas de cada linha == coluna Total', () => {
  for (const l of dreC.linhas) {
    assert.equal(rd(l.meses.reduce((a, b) => a + b, 0)), rd(l.total), l.conta)
  }
})

t('resumo mensal bate com o DRE', () => {
  const rm = resumoMensal(lancamentos, 2026, 'competencia')
  for (let m = 0; m < 12; m++) assert.equal(rd(rm[m].receita), rd(dreC.receitaBruta[m]))
})

console.log('\n── §5.1 produção: mesmo dia SOMA (era o bug do gráfico) ──────')

const prodDup: Producao[] = [
  { id: 1, data: '2026-08-17', quantidade: 10, lote_id: null, observacoes: null },
  { id: 2, data: '2026-08-17', quantidade: 15, lote_id: null, observacoes: null },
  { id: 3, data: '2026-08-16', quantidade: 12, lote_id: null, observacoes: null },
]

t('dois registros no mesmo dia somam 25 (antes o gráfico mostrava 15)', () =>
  assert.equal(ovosPorDia(prodDup).get('2026-08-17'), 25))

t('cartão "hoje" e gráfico usam a MESMA função — não podem divergir', () => {
  const r = resumoProducao(prodDup, '2026-08-17')
  assert.equal(r.hoje, ovosPorDia(prodDup).get('2026-08-17'))
  assert.equal(r.hoje, 25)
})

t('total do mês soma tudo: 37 ovos', () =>
  assert.equal(resumoProducao(prodDup, '2026-08-17').mes, 37))

t('média usa os dias reais (2 dias, 37 ovos = 18,5), não divide por 30', () =>
  assert.equal(resumoProducao(prodDup, '2026-08-17').mediaDia, 18.5))

t('dúzias preservam o resto: 25 ovos = "2 dz + 1"', () => {
  assert.equal(duzias(25), '2 dz + 1')
  assert.equal(duzias(24), '2 dz')
  assert.equal(duzias(7), '7 ovos')
  assert.equal(duzias(1), '1 ovo')
  assert.equal(duzias(0), '0 ovos')
})

t('taxa de postura: 10 ovos/dia com 21 aves ≈ 47,6%', () =>
  assert.equal(rd(taxaPostura(10, 21)!), 47.62))

console.log('\n── §5.3 saúde: vencidas aparecem ─────────────────────────────')

const saudeTeste: Saude[] = [
  { id: 1, data: '2026-06-01', tipo: 'Vacina', produto: 'Newcastle', lote_id: null,
    quantidade_aves: 21, custo: 50, proxima_aplicacao: '2026-07-01', concluida: false, observacoes: null },
  { id: 2, data: '2026-08-01', tipo: 'Vacina', produto: 'Marek', lote_id: null,
    quantidade_aves: 21, custo: 50, proxima_aplicacao: '2026-09-01', concluida: false, observacoes: null },
  { id: 3, data: '2026-08-10', tipo: 'Vermífugo', produto: 'Vermivet', lote_id: null,
    quantidade_aves: 21, custo: 30, proxima_aplicacao: '2026-08-17', concluida: false, observacoes: null },
  { id: 4, data: '2026-05-01', tipo: 'Vacina', produto: 'Bouba', lote_id: null,
    quantidade_aves: 21, custo: 20, proxima_aplicacao: '2026-06-01', concluida: true, observacoes: null },
]

t('a vacina VENCIDA aparece (o sistema antigo a escondia)', () => {
  const p = pendenciasSaude(saudeTeste, '2026-08-17')
  const nomes = p.map((a) => a.registro.produto)
  assert.ok(nomes.includes('Newcastle'), 'Newcastle vencida deve aparecer')
})

t('classificação: atrasada / hoje / próxima / concluída', () => {
  const a = alertasSaude(saudeTeste, '2026-08-17')
  const por = Object.fromEntries(a.map((x) => [x.registro.produto, x.situacao]))
  assert.equal(por['Newcastle'], 'atrasada')
  assert.equal(por['Vermivet'], 'hoje')
  assert.equal(por['Marek'], 'proxima')
  assert.equal(por['Bouba'], 'concluida')
})

t('a mais atrasada vem primeiro na lista', () =>
  assert.equal(alertasSaude(saudeTeste, '2026-08-17')[0].registro.produto, 'Newcastle'))

t('marcar como concluída tira da lista de pendências', () => {
  const feita = saudeTeste.map((s) => (s.id === 1 ? { ...s, concluida: true } : s))
  assert.ok(!pendenciasSaude(feita, '2026-08-17').some((a) => a.registro.produto === 'Newcastle'))
})

console.log('\n── Formatação e validação ────────────────────────────────────')

t('datas nunca escorregam de fuso (bug clássico do new Date)', () => {
  assert.equal(dataBR('2026-08-17'), '17/08/2026')
  assert.equal(dataBR('2026-01-01'), '01/01/2026')
  assert.equal(dataBR(null), '—')
})

t('data inválida é rejeitada (31/02 não passa)', () => {
  assert.equal(dataValida('2026-02-31'), false)
  assert.equal(dataValida('2026-02-28'), true)
  assert.equal(dataValida('2026-13-01'), false)
  assert.equal(dataValida('02/02/2026'), false) // formato BR não entra no banco
  assert.equal(dataValida(''), false)
})

t('§5.6 valor zero é um número válido, não "vazio"', () => {
  assert.equal(paraNumero('0'), 0)
  assert.notEqual(paraNumero('0'), null)
  assert.equal(paraNumero(''), null)
  assert.equal(paraNumero('7,33'), 7.33)
  assert.equal(paraNumero('1.234,56'), 1234.56)
  assert.equal(paraNumero('abc'), null)
})

t('dinheiro em formato brasileiro', () => {
  assert.match(dinheiro(1234.5), /1\.234,50/)
  assert.match(dinheiro(-50), /^-\s*R\$\s*50,00$/u)
  assert.equal(dinheiro(null), '—')
  // o Intl usa espaço não separável entre R$ e o número — normalizamos p/ comparar
  assert.equal(dinheiro(0).replace(/\s/gu, ' '), 'R$ 0,00')
})

t('diferença de dias atravessa mês e ano corretamente', () => {
  assert.equal(diffDias('2026-08-17', '2026-08-17'), 0)
  assert.equal(diffDias('2026-08-31', '2026-09-01'), 1)
  assert.equal(diffDias('2026-12-31', '2027-01-01'), 1)
  assert.equal(diffDias('2026-07-01', '2026-06-01'), -30)
})

console.log('\n── Dúzia: custo vindo das vendas (sem registro de postura) ───')

t('todas as 19 vendas de ovos estão em dúzia', () => {
  const vendas = lancamentos.filter((l) => l.categoria === 'Venda de ovos' && l.tipo === 'Receita')
  assert.equal(vendas.length, 19)
  assert.ok(vendas.every((v) => v.unidade === 'dúzia'))
  assert.ok(vendas.every((v) => duziasDaVenda(v) === Number(v.quantidade)))
})

t('conversão de unidade: dúzia, ovo e unidade', () => {
  const base = lancamentos.find((l) => l.categoria === 'Venda de ovos')!
  assert.equal(duziasDaVenda({ ...base, unidade: 'dúzia', quantidade: 2.5 }), 2.5)
  assert.equal(duziasDaVenda({ ...base, unidade: 'ovo', quantidade: 24 }), 2)
  assert.equal(duziasDaVenda({ ...base, unidade: 'unidade', quantidade: 6 }), 0.5)
  // unidade que não converte devolve null em vez de virar zero silencioso
  assert.equal(duziasDaVenda({ ...base, unidade: 'kg', quantidade: 3 }), null)
  // despesa e outras receitas não contam como dúzia vendida
  assert.equal(duziasDaVenda({ ...base, tipo: 'Despesa' }), null)
  assert.equal(duziasDaVenda({ ...base, categoria: 'Outras receitas' }), null)
})

t('julho: 22 dúzias, R$ 176,00 de receita, R$ 237,00 de custeio', () => {
  const a = analiseDuzia(lancamentos, [], '2026-07-01', '2026-07-31')
  assert.equal(a.duziasVendidas, 22)
  assert.equal(rd(a.receitaOvos), 176)
  assert.equal(rd(a.custo), 237)
  assert.equal(rd(a.custoPorDuzia!), 10.77)
  assert.equal(rd(a.precoMedio!), 8)
  assert.equal(rd(a.margem!), -2.77)
})

t('agosto: custo caiu para R$ 9,10 a dúzia', () => {
  const a = analiseDuzia(lancamentos, [], '2026-08-01', '2026-08-31')
  assert.equal(a.duziasVendidas, 14.5)
  assert.equal(rd(a.custoPorDuzia!), 9.1)
  assert.equal(rd(a.margem!), -1.1)
})

t('compra de aves NÃO entra no custo por dúzia (é investimento)', () => {
  const a = analiseDuzia(lancamentos, [], '2026-02-01', '2026-02-28')
  assert.equal(rd(a.custo), 394.3) // 210 ração + 132,30 água/luz + 52 manutenção
  assert.ok(!String(a.custo).includes('441'))
})

t('mês sem venda não inventa custo por dúzia (não divide por zero)', () => {
  const a = analiseDuzia(lancamentos, [], '2026-05-01', '2026-05-31')
  assert.equal(a.duziasVendidas, 0)
  assert.equal(a.custoPorDuzia, null)
  assert.equal(a.margem, null)
  assert.ok(a.custo > 0)
})

t('a margem percentual acompanha o sinal da margem', () => {
  const a = analiseDuzia(lancamentos, [], '2026-07-01', '2026-08-31')
  assert.ok(a.margem! < 0)
  assert.ok(a.margemPct! < 0)
  assert.equal(rd(a.margemPct!), rd((a.margem! / a.precoMedio!) * 100))
})

t('venda em unidade não conversível é contada e sinalizada', () => {
  const sujo = [
    ...lancamentos,
    { ...lancamentos.find((l) => l.categoria === 'Venda de ovos')!, id: 999, unidade: 'caixa' },
  ]
  const a = analiseDuzia(sujo, [], '2026-01-01', '2026-12-31')
  assert.equal(a.vendasSemConversao, 1)
})

t('primeira venda de ovos é 02/07/2026', () =>
  assert.equal(primeiraVendaOvos(lancamentos), '2026-07-02'))

t('a janela nunca começa antes da primeira venda', () => {
  // 90 dias antes de 17/08 cairia em 20/05, quando as aves só cresciam
  const j = janelaCusto(lancamentos, 90, '2026-08-17')
  assert.equal(j.de, '2026-07-02')
  assert.equal(j.ate, '2026-08-17')
  assert.equal(j.desdeAPrimeiraVenda, true)
})

t('janela curta fica dentro do período produtivo', () => {
  const j = janelaCusto(lancamentos, 30, '2026-08-17')
  assert.equal(j.de, '2026-07-19')
  assert.equal(j.desdeAPrimeiraVenda, false)
})

t('desde a primeira venda: R$ 10,11 de custo contra R$ 8,00 de preço', () => {
  const j = janelaCusto(lancamentos, 90, '2026-08-17')
  const a = analiseDuzia(lancamentos, [], j.de, j.ate)
  assert.equal(a.duziasVendidas, 36.5)
  assert.equal(rd(a.custoPorDuzia!), 10.11)
  assert.equal(rd(a.precoMedio!), 8)
  assert.equal(rd(a.margem!), -2.11)
})

t('série mensal bate com o cálculo avulso de cada mês', () => {
  const serie = serieDuziaMensal(lancamentos, [], 2026)
  assert.equal(serie.length, 12)
  assert.equal(rd(serie[6].custoPorDuzia!), 10.77) // julho
  assert.equal(rd(serie[7].custoPorDuzia!), 9.1) // agosto
  assert.equal(serie[4].custoPorDuzia, null) // maio, sem venda
  const soma = serie.reduce((s, m) => s + m.duzias, 0)
  assert.equal(soma, 36.5)
})

t('com postura registrada, separa dúzia produzida de dúzia vendida', () => {
  const prod: Producao[] = [
    { id: 1, data: '2026-08-05', quantidade: 240, lote_id: null, observacoes: null },
  ]
  const a = analiseDuzia(lancamentos, prod, '2026-08-01', '2026-08-31')
  assert.equal(a.duziasProduzidas, 20)
  assert.equal(a.duziasVendidas, 14.5) // 5,5 dz ficaram em casa ou se perderam
  assert.equal(rd(a.custoPorDuziaProduzida!), rd(132 / 20))
  assert.equal(rd(a.custoPorDuzia!), 9.1)
})

console.log('\n── Custo por dúzia produzida (compatibilidade) ───────────────')

t('sem postura registrada, o custo por dúzia PRODUZIDA continua indisponível', () => {
  const r = custoPorDuzia(lancamentos, [], '2026-01-01', '2026-12-31')
  assert.equal(r.porDuzia, null)
  assert.ok(r.custo > 0)
  // ...mas o custo por dúzia VENDIDA já funciona com os dados de hoje
  assert.ok(analiseDuzia(lancamentos, [], '2026-07-01', '2026-08-31').custoPorDuzia! > 0)
})

t('com produção, calcula custo de produção / dúzias', () => {
  const prod: Producao[] = [
    { id: 1, data: '2026-08-01', quantidade: 120, lote_id: null, observacoes: null },
  ]
  const r = custoPorDuzia(lancamentos, prod, '2026-08-01', '2026-08-31')
  assert.equal(r.duzias, 10)
  assert.equal(rd(r.porDuzia!), rd(r.custo / 10))
  // agosto: ração 132 (compra de aves é investimento e NÃO entra no custeio)
  assert.equal(rd(r.custo), 132)
})

console.log(`\n${ok} verificações passaram.\n`)
