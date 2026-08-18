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

## Custo e margem por dúzia — automático

Como toda venda de ovos é lançada em dúzia, as dúzias vendidas saem dos próprios
lançamentos. **Não é preciso registrar a postura diária** para saber se o preço
cobre o custo.

O cálculo é: tudo que é custo de produção no período (ração, embalagem,
transporte, água/luz, manutenção, saúde, impostos) dividido pelas dúzias
vendidas no mesmo período. A compra de aves fica de fora, porque é investimento,
não custo de operação.

**A janela nunca começa antes da primeira venda.** De fevereiro a junho havia
custo e nenhuma dúzia para vender — as aves estavam crescendo. Incluir esses
meses faria o custo por dúzia estourar para R$ 41,12, um número sem uso
nenhum para decidir preço. O indicador usa os últimos 90 dias ou a data da
primeira venda, o que for mais recente.

O que os seus dados mostram hoje:

| Mês | Dúzias | Custo/dz | Preço/dz | Margem |
|---|---|---|---|---|
| Julho | 22,0 | R$ 10,77 | R$ 8,00 | −R$ 2,77 |
| Agosto | 14,5 | R$ 9,10 | R$ 8,00 | −R$ 1,10 |

Ao lançar uma venda de ovos, a unidade já vem como **dúzia** e o formulário
mostra na hora o preço por dúzia comparado ao seu custo.

Registrar a postura continua valendo a pena, mas por outro motivo: aí dá para
ver **quantas dúzias foram produzidas e não vendidas** (consumo próprio, quebra,
estoque) e acompanhar a taxa de postura do plantel.

## O que ganhou de novo

- **Taxa de postura** (ovos por ave por dia).
- **Backup** em Excel e em JSON, pela tela Ajustes.
- **Aviso de estoque baixo** e de saldo negativo.
- **Dois acessos** com login, vendo os mesmos dados.
- **Instalável no celular** como aplicativo.

---

## Sobre as chaves do Supabase

O Supabase trocou os nomes das chaves. A que o sistema usa é a **Publishable
key** (`sb_publishable_...`), que substituiu a antiga *anon* e é feita para ficar
no navegador. A chave **anon** antiga (`eyJ...`) continua funcionando enquanto o
Supabase não a aposentar.

A tela de configuração **recusa** a Secret key e a service_role: coladas ali,
ficariam expostas no site e dariam acesso total ao banco, ignorando o login.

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
npm test          # 48 verificações dos cálculos contra os dados reais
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
  componentes/     UI, layout, gráficos, cartões, ícones, painel da dúzia
  paginas/         uma por tela
supabase/
  01_schema.sql    estrutura do banco  (rodar primeiro)
  02_dados.sql     seus dados migrados (rodar depois)
  gerar_migracao.py  regera o 02 a partir de um galinhas.db
testes/
  calculos.test.ts   os 48 testes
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

Há também `testes/simulador/exportacao.mjs`, que baixa as planilhas pelo
navegador de verdade para conferir que as células saem como número.

### Aviso sobre dados no repositório

`supabase/02_dados.sql` e `testes/dados-reais.json` contêm os lançamentos
financeiros reais. Se subir para o GitHub, **use repositório privado**.
