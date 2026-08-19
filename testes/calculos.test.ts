/* Testes dos cálculos contra os DADOS REAIS migrados do galinhas.db.
   Rodar:  npm test                                                          */
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  analiseDuzia,
  duziasDaVenda,
  fonteOvos,
  ovosEstimadosPorDia,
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
  coberturaEstoque,
  precoPorCliente,
  racaoPorDuzia,
  reciboVenda,
  vendasFrequentes,
  RECEITA_OUTRAS,
  DESPESA_OUTRAS,
} from '../src/lib/calculos.ts'
import {
  duzias,
  dataBR,
  dinheiro,
  paraNumero,
  paraCampo,
  paraCampoMoeda,
  arredondar,
  dataValida,
  dataNoFuturo,
  telefoneWhatsApp,
  variacaoPct,
  diffDias,
} from '../src/lib/formato.ts'
import type {
  Cliente,
  EstoqueMov,
  EstoqueProduto,
  EstoqueSaldo,
  Lancamento,
  Producao,
  Saude,
} from '../src/lib/tipos.ts'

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
  const r = resumoProducao(ovosPorDia(prodDup), '2026-08-17')
  assert.equal(r.hoje, ovosPorDia(prodDup).get('2026-08-17'))
  assert.equal(r.hoje, 25)
})

t('total do mês soma tudo: 37 ovos', () =>
  assert.equal(resumoProducao(ovosPorDia(prodDup), '2026-08-17').mes, 37))

t('média usa os dias reais (2 dias, 37 ovos = 18,5), não divide por 30', () =>
  assert.equal(resumoProducao(ovosPorDia(prodDup), '2026-08-17').mediaDia, 18.5))

t('dúzias preservam o resto: 25 ovos = "2 dz + 1"', () => {
  assert.equal(duzias(25), '2 dz + 1')
  assert.equal(duzias(24), '2 dz')
  assert.equal(duzias(7), '7 ovos')
  assert.equal(duzias(1), '1 ovo')
  assert.equal(duzias(0), '0 ovos')
})

t('taxa de postura: 10 ovos/dia com 21 aves ≈ 47,6%', () =>
  assert.equal(rd(taxaPostura(10, 21)!), 47.62))

console.log('\n── Ovos estimados pelas vendas ───────────────────────────────')

t('sem coleta registrada, os ovos saem das vendas (dúzias × 12)', () => {
  const f = fonteOvos([], lancamentos)
  assert.equal(f.origem, 'estimativa')
  assert.equal(f.temRegistro, false)
  assert.equal(f.temEstimativa, true)
  // 36,5 dúzias vendidas no ano = 438 ovos
  const total = [...f.porDia.values()].reduce((a, b) => a + b, 0)
  assert.equal(total, 438)
})

t('venda de 2,5 dúzias vira 30 ovos no dia da venda', () => {
  const m = ovosEstimadosPorDia(lancamentos)
  assert.equal(m.get('2026-08-17'), 30) // 2,5 dz
  assert.equal(m.get('2026-07-02'), 66) // 5,5 dz
  assert.equal(m.get('2026-08-10'), 36) // 3 dz
})

t('só venda de OVOS entra na estimativa', () => {
  const outras = lancamentos.map((l) =>
    l.categoria === 'Venda de ovos' ? { ...l, categoria: 'Outras receitas' } : l,
  )
  assert.equal(ovosEstimadosPorDia(outras).size, 0)
})

t('despesa nunca vira ovo', () => {
  const m = ovosEstimadosPorDia(lancamentos.filter((l) => l.tipo === 'Despesa'))
  assert.equal(m.size, 0)
})

t('a coleta registrada VENCE a estimativa naquele dia', () => {
  // 17/08 tem venda de 2,5 dz (30 ovos estimados); a coleta diz 41
  const coleta: Producao[] = [
    { id: 1, data: '2026-08-17', quantidade: 41, lote_id: null, observacoes: null },
  ]
  const f = fonteOvos(coleta, lancamentos)
  assert.equal(f.porDia.get('2026-08-17'), 41) // real, não 30
  assert.equal(f.porDia.get('2026-08-14'), 12) // dia sem coleta segue estimado (1 dz)
  assert.equal(f.origem, 'misto')
})

t('com coleta em todos os dias de venda, a origem é só registro', () => {
  const coleta: Producao[] = [...ovosEstimadosPorDia(lancamentos).keys()].map((data, i) => ({
    id: i + 1,
    data,
    quantidade: 40,
    lote_id: null,
    observacoes: null,
  }))
  const f = fonteOvos(coleta, lancamentos)
  assert.equal(f.origem, 'registro')
  assert.equal(f.temEstimativa, false)
})

t('a postura estimada usa a média diária, não o pico do dia da venda', () => {
  const f = fonteOvos([], lancamentos)
  const r = resumoProducao(f.porDia, '2026-08-17')
  // 438 ovos entre 02/07 e 17/08 (47 dias) = 9,3 ovos/dia
  assert.equal(rd(r.mediaDia), 9.32)
  assert.equal(rd(taxaPostura(r.mediaDia, 21)!), 44.38) // 438 ovos / 47 dias / 21 aves
  // o total do mês de agosto: 14,5 dz = 174 ovos
  assert.equal(r.mes, 174)
})

t('estimativa NÃO entra como dúzia produzida — senão nunca haveria sobra', () => {
  // duziasProduzidas continua vindo só da coleta real
  const a = analiseDuzia(lancamentos, [], '2026-07-01', '2026-08-31')
  assert.equal(a.duziasProduzidas, null)
  assert.equal(a.duziasVendidas, 36.5)
})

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


/* ══════════════════════════════════════════════════════════════════════════
   BUG DO VALOR: "R$ 8,00 virava R$ 800,00"

   Duas portas levavam ao mesmo estrago:
     1. o formulário preenchia o total com (qtd × unit).toFixed(2) = "8.00";
     2. abrir um lançamento para editar jogava String(8.5) = "8.5" no campo.
   Nos dois casos paraNumero apagava o ponto como se fosse separador de
   milhar. Estes testes trancam a porta.
   ══════════════════════════════════════════════════════════════════════════ */

console.log('\n── O bug do valor: 8,00 não pode virar 800 ───────────────────')

t('ponto com 1 ou 2 casas é DECIMAL, não milhar', () => {
  assert.equal(paraNumero('8.00'), 8)
  assert.equal(paraNumero('8.0'), 8)
  assert.equal(paraNumero('8.5'), 8.5)
  assert.equal(paraNumero('16.00'), 16)
  assert.equal(paraNumero('0.50'), 0.5)
  assert.equal(paraNumero('21.5'), 21.5)
  assert.equal(paraNumero('1234.56'), 1234.56)
})

t('ponto em grupos de 3 continua sendo milhar do padrão brasileiro', () => {
  assert.equal(paraNumero('1.234'), 1234)
  assert.equal(paraNumero('12.345.678'), 12345678)
  assert.equal(paraNumero('8.000'), 8000)
})

t('vírgula é sempre decimal; os dois juntos: o último manda', () => {
  assert.equal(paraNumero('8,50'), 8.5)
  assert.equal(paraNumero('1.234,56'), 1234.56)
  assert.equal(paraNumero('1,234.56'), 1234.56)
  assert.equal(paraNumero('1.234.567,89'), 1234567.89)
})

t('aceita R$, espaço e sinal; vazio continua sendo null (não zero)', () => {
  assert.equal(paraNumero('R$ 8,50'), 8.5)
  assert.equal(paraNumero(' 8,50 '), 8.5)
  assert.equal(paraNumero('-8,50'), -8.5)
  assert.equal(paraNumero(''), null)
  assert.equal(paraNumero('   '), null)
  assert.equal(paraNumero('abc'), null)
  assert.equal(paraNumero('8,5,3'), null) // três partes sem grupo de 3
  assert.equal(paraNumero('8.5.3'), null)
  assert.equal(paraNumero('1.234.567'), 1234567)
  assert.equal(paraNumero(0), 0) // §5.6: zero é valor
})

t('o cálculo automático do formulário devolve o mesmo número que entrou', () => {
  // 1 dúzia × R$ 8,00 -> o texto que vai para o campo -> de volta a número
  const q = 1
  const unit = 8
  const noCampo = paraCampoMoeda(arredondar(q * unit))
  assert.equal(noCampo, '8,00')
  assert.equal(paraNumero(noCampo), 8) // antes: 800
})

t('editar e salvar sem mexer no valor NÃO muda o valor (ida e volta)', () => {
  for (const n of [8, 8.5, 21.5, 50.5, 2.5, 0, 1234.56, 0.05]) {
    assert.equal(paraNumero(paraCampoMoeda(n)), n, `moeda ${n}`)
    assert.equal(paraNumero(paraCampo(n)), n, `campo ${n}`)
  }
})

t('paraCampo nunca usa ponto — nem como decimal, nem como milhar', () => {
  assert.equal(paraCampo(8.5), '8,5')
  assert.equal(paraCampo(1234.5), '1234,5')
  assert.equal(paraCampoMoeda(1234.5), '1234,50')
  assert.equal(paraCampo(null), '')
  assert.equal(paraCampoMoeda(undefined), '')
})

t('arredondar mata o resíduo de ponto flutuante do DRE', () => {
  assert.equal(arredondar(0.1 + 0.2 - 0.3), 0)
  assert.equal(arredondar(2.78e-17), 0)
  assert.ok(Object.is(arredondar(-0.001), 0)) // não devolve -0
  assert.equal(arredondar(8.005), 8.01)
  assert.equal(arredondar(1.005), 1.01)
})

console.log('\n── DRE: nada pode sumir e nada pode virar 2,8e-17 ────────────')

t('categoria fora do plano de contas NÃO some mais do resultado', () => {
  const extras: Lancamento[] = [
    {
      id: 9001, data: '2026-08-10', tipo: 'Receita', categoria: 'Venda de esterco',
      descricao: null, cliente_id: null, quantidade: null, unidade: null,
      valor_unitario: null, valor_total: 500, forma_pagamento: null, observacoes: null,
      recebido: true, data_recebimento: '2026-08-10',
    },
    {
      id: 9002, data: '2026-08-11', tipo: 'Despesa', categoria: 'Aluguel do galpão',
      descricao: null, cliente_id: null, quantidade: null, unidade: null,
      valor_unitario: null, valor_total: 100, forma_pagamento: null, observacoes: null,
      recebido: true, data_recebimento: '2026-08-11',
    },
  ]
  const dre = montarDRE(extras, 2026, 'competencia')
  const ago = 7 // índice de agosto
  assert.equal(dre.receitaBruta[ago], 500)
  assert.equal(dre.despesaFixa[ago], 100)
  assert.equal(dre.resultado[ago], 400) // antes: -100, com os 500 sumidos
  assert.deepEqual(dre.categoriasExtras, ['Aluguel do galpão', 'Venda de esterco'])
  assert.ok(dre.linhas.some((l) => l.conta === RECEITA_OUTRAS))
  assert.ok(dre.linhas.some((l) => l.conta === DESPESA_OUTRAS))
})

t('um mês que soma zero mostra ZERO, não 2,78e-17', () => {
  const centavos: Lancamento[] = [
    ['Receita', 'Venda de ovos', 0.1],
    ['Receita', 'Outras receitas', 0.2],
    ['Despesa', 'Ração', 0.1],
    ['Despesa', 'Água/Luz', 0.2],
  ].map(([tipo, categoria, valor], i) => ({
    id: 9100 + i, data: '2026-03-05', tipo: tipo as 'Receita' | 'Despesa',
    categoria: categoria as string, descricao: null, cliente_id: null, quantidade: null,
    unidade: null, valor_unitario: null, valor_total: valor as number,
    forma_pagamento: null, observacoes: null, recebido: true, data_recebimento: '2026-03-05',
  }))
  const dre = montarDRE(centavos, 2026, 'competencia')
  assert.equal(dre.resultadoOperacional[2], 0) // março
  assert.equal(dre.resultado[2], 0)
})

t('o DRE dos dados reais continua fechando com os totais', () => {
  const dre = montarDRE(lancamentos, 2026, 'competencia')
  assert.equal(dre.categoriasExtras.length, 0)
  const tt = totais(lancamentos)
  assert.equal(rd(dre.receitaBruta.reduce((a, b) => a + b, 0)), rd(tt.receita))
})

console.log('\n── Produção: média recente e data no futuro ──────────────────')

const dia = (d: string, q: number, id = 0): Producao => ({
  id, data: d, quantidade: q, lote_id: null, observacoes: null,
})

t('um registro com data futura não estraga mais a média', () => {
  const mapa = ovosPorDia([dia('2026-08-19', 100, 1), dia('2026-12-31', 100, 2)])
  const r = resumoProducao(mapa, '2026-08-19', 30)
  assert.equal(r.registrosFuturos, 1)
  assert.equal(r.total, 100) // o de dezembro fica fora
  assert.equal(r.mediaRecente, 100) // um dia com registro, um dia de janela
})

t('a média recente reflete o plantel de hoje, não o de seis meses atrás', () => {
  // 20 ovos/dia em janeiro, 60 ovos/dia nos últimos 10 dias
  const registros: Producao[] = []
  for (let i = 0; i < 31; i++) {
    registros.push(dia(`2026-01-${String(i + 1).padStart(2, '0')}`, 20, i))
  }
  for (let i = 10; i <= 19; i++) {
    registros.push(dia(`2026-08-${String(i).padStart(2, '0')}`, 60, 100 + i))
  }
  const r = resumoProducao(ovosPorDia(registros), '2026-08-19', 30)
  assert.ok(r.mediaDia < 6, `média do histórico ${r.mediaDia}`)
  assert.equal(rd(r.mediaRecente), 20) // 600 ovos em 30 dias
  // com 21 aves: postura recente ~95%, não os ~5% que a média antiga daria
  assert.ok(taxaPostura(r.mediaRecente, 21)! > 90)
  assert.ok(taxaPostura(r.mediaDia, 21)! < 30)
})

t('parar de registrar por 30 dias não vira "postura 0%"', () => {
  // registros só até junho; hoje é 19/08
  const registros = Array.from({ length: 10 }, (_, i) =>
    dia(`2026-06-${String(i + 1).padStart(2, '0')}`, 20, i),
  )
  const r = resumoProducao(ovosPorDia(registros), '2026-08-19', 30)
  assert.equal(r.semRegistroRecente, true)
  assert.equal(r.mediaRecente, 0)
  assert.ok(r.total > 0) // o histórico continua lá
})

t('com registro na janela, semRegistroRecente é falso', () => {
  const r = resumoProducao(ovosPorDia([dia('2026-08-18', 30, 1)]), '2026-08-19', 30)
  assert.equal(r.semRegistroRecente, false)
})

t('base vazia não é "parou de registrar" — é "nunca registrou"', () => {
  const r = resumoProducao(new Map(), '2026-08-19', 30)
  assert.equal(r.semRegistroRecente, false)
  assert.equal(r.mediaRecente, 0)
})

t('data no futuro é reconhecida', () => {
  assert.equal(dataNoFuturo('2027-01-01', '2026-08-19'), true)
  assert.equal(dataNoFuturo('2026-08-19', '2026-08-19'), false)
  assert.equal(dataNoFuturo('2026-08-18', '2026-08-19'), false)
  assert.equal(dataNoFuturo(null, '2026-08-19'), false)
})

console.log('\n── Dúzia: mês de volume baixo não vira "R$ 400 por dúzia" ────')

t('mês com pouquíssima venda fica sem custo por dúzia', () => {
  const abril: Lancamento[] = [
    {
      id: 9200, data: '2026-04-05', tipo: 'Despesa', categoria: 'Água/Luz',
      descricao: null, cliente_id: null, quantidade: null, unidade: null,
      valor_unitario: null, valor_total: 400, forma_pagamento: null, observacoes: null,
      recebido: true, data_recebimento: '2026-04-05',
    },
    {
      id: 9201, data: '2026-04-06', tipo: 'Receita', categoria: 'Venda de ovos',
      descricao: null, cliente_id: null, quantidade: 1, unidade: 'dúzia',
      valor_unitario: 9, valor_total: 9, forma_pagamento: null, observacoes: null,
      recebido: true, data_recebimento: '2026-04-06',
    },
  ]
  const a = analiseDuzia(abril, [], '2026-04-01', '2026-04-30')
  assert.equal(a.confiavel, false)
  assert.equal(rd(a.custoPorDuzia!), 400) // o número cru continua disponível
  const serie = serieDuziaMensal(abril, [], 2026)
  assert.equal(serie[3].custoPorDuzia, null) // ...mas não vai para o gráfico
  assert.equal(serie[3].margem, null)
})

t('a receita das vendas sem conversão é somada e informada', () => {
  const junho: Lancamento[] = [
    {
      id: 9300, data: '2026-06-10', tipo: 'Receita', categoria: 'Venda de ovos',
      descricao: null, cliente_id: null, quantidade: null, unidade: null,
      valor_unitario: null, valor_total: 50, forma_pagamento: null, observacoes: null,
      recebido: true, data_recebimento: '2026-06-10',
    },
  ]
  const a = analiseDuzia(junho, [], '2026-06-01', '2026-06-30')
  assert.equal(a.vendasSemConversao, 1)
  assert.equal(a.receitaSemConversao, 50)
})

console.log('\n── Atalhos de venda e preço por cliente ──────────────────────')

const venda = (
  id: number, data: string, cliente: number | null, dz: number, unit: number, recebido = true,
): Lancamento => ({
  id, data, tipo: 'Receita', categoria: 'Venda de ovos', descricao: null,
  cliente_id: cliente, quantidade: dz, unidade: 'dúzia', valor_unitario: unit,
  valor_total: rd(dz * unit), forma_pagamento: 'Dinheiro', observacoes: null,
  recebido, data_recebimento: recebido ? data : null,
})

t('o preço por cliente é o da venda MAIS RECENTE', () => {
  const vs = [venda(1, '2026-07-01', 5, 2, 7), venda(2, '2026-08-10', 5, 2, 8)]
  const p = precoPorCliente(vs).get(5)!
  assert.equal(p.precoPorDuzia, 8)
  assert.equal(p.data, '2026-08-10')
  assert.equal(p.duzias, 2)
})

t('a venda que mais se repete vira atalho, na ordem certa', () => {
  const vs = [
    venda(1, '2026-08-01', 5, 2, 8),
    venda(2, '2026-08-05', 5, 2, 8),
    venda(3, '2026-08-10', 5, 2, 8),
    venda(4, '2026-08-11', 7, 1, 8),
    venda(5, '2026-01-01', 9, 5, 8), // fora da janela de 60 dias
  ]
  const f = vendasFrequentes(vs, 60, '2026-08-19', 3)
  assert.equal(f.length, 2)
  assert.equal(f[0].cliente_id, 5)
  assert.equal(f[0].vezes, 3)
  assert.equal(f[0].quantidade, 2)
  assert.equal(f[0].valorTotal, 16)
  assert.equal(f[1].cliente_id, 7)
})

t('o atalho repete o comportamento da venda mais recente daquele padrão', () => {
  const vs = [venda(1, '2026-08-01', 5, 2, 8, true), venda(2, '2026-08-10', 5, 2, 8, false)]
  const f = vendasFrequentes(vs, 60, '2026-08-19', 3)
  assert.equal(f[0].recebido, false)
  assert.equal(f[0].ultima, '2026-08-10')
})

t('o recibo do WhatsApp tem cliente, data, quantidade e total', () => {
  const cli: Cliente = {
    id: 5, nome: 'João', telefone: '(11) 98765-4321', email: null,
    endereco: null, observacoes: null,
  }
  // o Intl usa espaço não separável depois do "R$"
  const txt = reciboVenda(venda(1, '2026-08-18', 5, 2, 8), cli, 24).replace(/\u00a0/g, ' ')
  assert.ok(txt.includes('João'))
  assert.ok(txt.includes('18/08/2026'))
  assert.ok(txt.includes('2 dúzia'))
  assert.ok(txt.includes('R$ 16,00'))
  assert.ok(txt.includes('R$ 24,00'))
})

t('o telefone vira número de WhatsApp com o 55 na frente', () => {
  assert.equal(telefoneWhatsApp('(11) 98765-4321'), '5511987654321')
  assert.equal(telefoneWhatsApp('5511987654321'), '5511987654321')
  assert.equal(telefoneWhatsApp('1234'), null)
  assert.equal(telefoneWhatsApp(null), null)
})

console.log('\n── Estoque: quantos dias ainda dá ────────────────────────────')

t('a cobertura vira uma DATA para comprar, não um limite para adivinhar', () => {
  const saldos: EstoqueSaldo[] = [
    {
      id: 1, nome: 'Ração postura', categoria: 'Ração', unidade: 'kg',
      estoque_minimo: 0, saldo: 18, custo_medio: 2,
    },
  ]
  // 120 kg consumidos em 60 dias = 2 kg/dia -> 18 kg dão 9 dias
  const movs: EstoqueMov[] = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1, produto_id: 1, data: `2026-07-${String(i * 3 + 1).padStart(2, '0')}`,
    tipo: 'Saída' as const, quantidade: 20, custo_unitario: null,
    lancamento_id: null, observacoes: null,
  }))
  const c = coberturaEstoque(saldos, movs, 60, '2026-08-19')[0]
  assert.equal(rd(c.consumoDia), 2)
  assert.equal(c.diasRestantes, 9)
  assert.equal(c.dataFim, '2026-08-28')
  assert.equal(c.urgente, false) // 9 dias > 7
})

t('produto JÁ ZERADO com consumo é o alerta mais urgente, não some da lista', () => {
  const saldos: EstoqueSaldo[] = [
    { id: 1, nome: 'Ração postura', categoria: 'Ração', unidade: 'kg', estoque_minimo: 0, saldo: 0, custo_medio: 2 },
  ]
  const movs: EstoqueMov[] = [
    { id: 1, produto_id: 1, data: '2026-08-01', tipo: 'Saída', quantidade: 120, custo_unitario: null, lancamento_id: null, observacoes: null },
  ]
  const c = coberturaEstoque(saldos, movs, 60, '2026-08-19')
  assert.equal(c.length, 1)
  assert.equal(c[0].diasRestantes, 0)
  assert.equal(c[0].urgente, true)
})

t('produto sem saída no período fica fora da lista (não divide por zero)', () => {
  const saldos: EstoqueSaldo[] = [
    { id: 1, nome: 'Bandeja', categoria: 'Embalagens', unidade: 'unidade', estoque_minimo: 0, saldo: 50, custo_medio: 1 },
  ]
  assert.equal(coberturaEstoque(saldos, [], 60, '2026-08-19').length, 0)
})

console.log('\n── Ração por dúzia ──────────────────────────────────────────')

t('divide os quilos de ração pelas dúzias vendidas e pelas aves', () => {
  const produtos: EstoqueProduto[] = [
    { id: 1, nome: 'Ração postura', categoria: 'Ração', unidade: 'kg', estoque_minimo: 0 },
    { id: 2, nome: 'Bandeja', categoria: 'Embalagens', unidade: 'unidade', estoque_minimo: 0 },
  ]
  const movs: EstoqueMov[] = [
    { id: 1, produto_id: 1, data: '2026-08-05', tipo: 'Saída', quantidade: 60, custo_unitario: null, lancamento_id: null, observacoes: null },
    { id: 2, produto_id: 2, data: '2026-08-05', tipo: 'Saída', quantidade: 10, custo_unitario: null, lancamento_id: null, observacoes: null },
  ]
  const vendas = [venda(1, '2026-08-06', 5, 20, 8)]
  const r = racaoPorDuzia(vendas, produtos, movs, 21, '2026-08-01', '2026-08-30')
  assert.equal(r.kg, 60) // a bandeja não conta
  assert.equal(r.duzias, 20)
  assert.equal(r.kgPorDuzia, 3)
  // 60 kg = 60000 g / (21 aves × 30 dias) ≈ 95 g por ave/dia
  assert.equal(rd(r.gramasPorAveDia!), 95.24)
})

console.log('\n── Comparação entre meses ───────────────────────────────────')

t('variação percentual, com proteção contra divisão por zero', () => {
  assert.equal(variacaoPct(120, 100), 20)
  assert.equal(variacaoPct(80, 100), -20)
  assert.equal(variacaoPct(100, 0), null)
  assert.equal(rd(variacaoPct(-50, -100)!), 50)
})


console.log(`\n${ok} verificações passaram.\n`)
