# Sistema de Controle de Galinhas — versão web

Substitui o programa em Python que rodava no computador. Agora roda na nuvem,
funciona no celular e é gratuito.

**Para colocar no ar, siga o `COMO_PUBLICAR.md`.**

---

## O que mudou

### Despesa não tem mais baixa

Era o seu pedido principal. Agora:

- **Despesa** entra como **paga na data do lançamento**. Não tem status, não
  aparece em lugar nenhum esperando baixa. Isso é garantido pelo próprio banco
  de dados (um gatilho força `pago = sim`), então não depende de ninguém lembrar.
- **Receita** tem o controle de recebimento, porque é o que você recebe depois.
  Ao lançar, existe um botão **“Já recebi este valor”**. Se não marcar, a venda
  vai para a tela **A Receber**.

As 16 despesas que estavam marcadas como “Pendente” no seu banco foram migradas
como pagas.

### Tela “A Receber”, feita para o fim do mês

As vendas em aberto ficam agrupadas por mês. Você toca em **Marcar mês**,
escolhe a data em que o dinheiro entrou e dá baixa em tudo de uma vez.

### DRE com dois regimes

- **Competência** — o mês da venda (como era antes).
- **Caixa** — o mês em que o dinheiro entrou de fato.

Você tinha o controle de recebimento mas nenhuma visão de caixa. Agora é um
toque para alternar. Exemplo dos seus dados: em julho você **vendeu** R$ 176,00,
mas **recebeu** R$ 120,00 — o resto caiu em agosto.

---

## Bugs corrigidos

| # | Problema no sistema antigo | Como ficou |
|---|---|---|
| 5.1 | Dois registros de ovos no mesmo dia: o cartão mostrava 25 e o gráfico 15 | O banco não aceita duas linhas no mesmo dia; registrar de novo **soma**. Cartão e gráfico usam a mesma função |
| 5.2 | Um `.bat` apagava o banco inteiro | Não existe mais. Backup automático do Supabase + botão de exportar |
| 5.3 | Vacina **vencida** nunca aparecia no alerta | Atrasadas vêm primeiro, com quantos dias de atraso, e podem ser marcadas como aplicadas |
| 5.4 | Plantel gravava data como `02/02/2026`, quebrando ordenação | Campo de data nativo + coluna `date` no banco. Impossível gravar errado. A data do seu lote foi corrigida |
| 5.5 | Histórico de um cliente mostrava as vendas de **todos** | Vínculo real por cliente, escolhido no formulário |
| 5.6 | Lançamento de R$ 0,00 era recusado | Zero é um valor válido |
| 5.7 | Export do DRE saía como texto, não dava para somar | Células numéricas de verdade, com formato de moeda (conferido: 234 células numéricas, zero texto) |
| 5.8 | Erro no formulário fechava a janela e perdia tudo | O formulário continua aberto e mostra o erro no campo certo |
| 5.9 | `.bat` sem aspas instalava versão errada e sujava a pasta | Não existe mais |
| 5.10 | Apagar todos os lançamentos reimportava a planilha sozinho | Não existe mais |
| 5.11 | Mesmo produto se dividia em “kg” e “saco”; “Valor Est.” era o total comprado, não o estoque | A unidade pertence ao produto. O valor é saldo × custo médio. Saldo negativo é sinalizado |
| 5.12 | Média/dia dividia sempre por 30; dúzias perdiam o resto; cor do DRE vinha do ano; relatórios presos no ano corrente | Média sobre o período real; “2 dz + 1”; cor por mês; seletor de ano |

## O que ganhou de novo

- **Custo por dúzia** e **margem por dúzia** — o número que diz se a criação
  fecha a conta. Aparece assim que houver produção registrada.
- **Taxa de postura** (ovos por ave por dia).
- **Backup** em Excel e em JSON, pela tela Ajustes.
- **Aviso de estoque baixo** e de saldo negativo.
- **Dois acessos** com login, vendo os mesmos dados.
- **Instalável no celular** como aplicativo.

---

## Sobre as cores dos gráficos

O padrão verde/vermelho para receita/despesa **foi testado e reprovado**: na
visão de quem tem daltonismo (cerca de 8% dos homens) as duas cores ficam a uma
distância de apenas ΔE 4,1 — praticamente indistinguíveis. A paleta usada é
**azul para receita e vermelho para despesa**, que mede ΔE 19,2 na mesma
simulação e passa em todos os critérios de contraste. Além disso todo gráfico
tem legenda escrita, então a cor nunca é a única pista.

---

## Para quem for mexer no código

```bash
npm install
npm run dev       # ambiente de desenvolvimento
npm test          # 34 verificações dos cálculos contra os dados reais
npm run checar    # conferência de tipos
npm run build     # gera a pasta dist/ para publicar
```

### Organização

```
src/
  lib/
    tipos.ts       tipos e listas (categorias, unidades, estrutura do DRE)
    formato.ts     datas, moeda, dúzias, validação
    calculos.ts    DRE, produção, alertas, custo por dúzia  ← o miolo, testado
    dados.tsx      carga dos dados e operações de gravação
    supabase.ts    conexão e tradução de erros
    exportar.ts    Excel do DRE e backup completo
  componentes/     UI, layout, gráficos, cartões, ícones
  paginas/         uma por tela
supabase/
  01_schema.sql    estrutura do banco  (rodar primeiro)
  02_dados.sql     seus dados migrados (rodar depois)
  gerar_migracao.py  regera o 02 a partir de um galinhas.db
testes/
  calculos.test.ts   os 34 testes
  simulador/         simulador do Supabase + captura de telas
```

As datas circulam sempre como texto `AAAA-MM-DD` e **nunca** passam por
`new Date('2026-08-17')` — no fuso do Brasil isso volta um dia. Há teste
cobrindo isso.

### Verificação visual

```bash
npx vite build --config testes/simulador/vite.config.ts
node testes/simulador/capturar.mjs
```

Renderiza o app real com os dados reais em três larguras de tela, tira print de
cada página e reprova automaticamente se houver estouro horizontal, alvo de
toque menor que o mínimo ou erro de JavaScript.
