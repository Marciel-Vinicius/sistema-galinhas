# Sistema de Controle de Galinhas — versão web

Substitui o programa em Python que rodava no computador. Agora roda na nuvem,
funciona no celular e é gratuito.

**Para colocar no ar, siga o `COMO_PUBLICAR.md`.**

---

# Versão 2.1 — o bug do valor e o que veio junto

## O bug: R$ 8,00 virava R$ 800,00

Lançar 1 dúzia a R$ 8,00 gravava **R$ 800,00**. A causa estava numa única
função, `paraNumero`, que apagava **todo** ponto antes de trocar a vírgula por
ponto — ela tratava o ponto sempre como separador de milhar.

Duas portas levavam ao mesmo estrago:

1. **O cálculo automático.** O formulário preenchia o total com
   `(quantidade × valor).toFixed(2)`, que produz `"8.00"`. Ao ler de volta,
   o ponto sumia e sobrava `800`. **Todo** total calculado automaticamente saía
   multiplicado por 100.
2. **A edição.** Abrir um lançamento existente jogava o número do banco no
   campo com `String(8.5)` = `"8.5"`. Bastava salvar — mesmo sem mexer no valor
   — para virar `85`. E o erro se multiplicava a cada nova edição: 85 → 850.

Isso atingia **todo campo numérico com casas decimais** do sistema, não só o
total: valor unitário, quantidade, custo por ave (Plantel), custo de tratamento
(Saúde), custo unitário e estoque mínimo (Estoque).

### Como ficou

`paraNumero` foi reescrita e passou a decidir pelo formato:

| Você digita | Vira | Por quê |
|---|---|---|
| `8,50` | 8,50 | vírgula é sempre decimal |
| `8.50` | 8,50 | ponto com 1 ou 2 casas é decimal |
| `1.234` | 1.234 | ponto em grupos de 3 é milhar |
| `1.234,56` | 1.234,56 | os dois juntos: o último manda |
| `R$ 8,50` | 8,50 | símbolo e espaço são ignorados |
| *(vazio)* | — | vazio não é zero |

Três reforços, para o problema não voltar por outro caminho:

- **O sistema nunca mais escreve número com ponto num campo.** Existe a função
  `paraCampo`, par exato de `paraNumero`: o que sai dela volta igual.
- **Todo campo numérico agora é o mesmo componente** (`CampoNumero`), que
  mostra na hora como o número foi **entendido** — "= R$ 8,50" logo abaixo do
  campo. Um mal-entendido aparece antes de salvar, não depois.
- **21 verificações automáticas** cobrem só esse caso, incluindo a ida e volta
  campo → banco → campo dos valores 8 · 8,5 · 21,5 · 50,5 · 2,5 · 0 · 1234,56.

Há ainda uma conferência que abre o sistema de verdade num navegador, digita
1 dúzia × 8 e reprova se o total não ficar R$ 8,00:
`node testes/simulador/conferir-valor.mjs`.

---

## Outros defeitos corrigidos nesta versão

### Dinheiro e cálculo

| Problema | Como ficou |
|---|---|
| Um lançamento de R$ 0,00 aberto para edição era **recalculado sozinho** e o zero se perdia | O total só é recalculado quando você mexe na quantidade ou no valor unitário |
| Limpar a quantidade deixava o total antigo parado no campo | O total acompanha: quantidade vazia, total vazio |
| Valor unitário negativo passava pela tela e o banco recusava **em inglês** | Validado na tela, com mensagem em português |
| Categoria fora do plano de contas **sumia do DRE** — o resultado do mês ficava errado em silêncio | Entra numa linha "fora do plano" e a tela avisa quais categorias são |
| O DRE mostrava "R$ 0,00" em verde para um mês que somava exatamente zero (resíduo de ponto flutuante: 2,78e-17) | Todo valor é arredondado a centavos antes de chegar na tela e na planilha |
| O filtro "Recebido" trazia **todas as despesas** junto | Traz só o dinheiro que entrou |
| A média de ovos por dia dividia pelo **histórico inteiro** — um plantel que cresceu ficava com a taxa de postura travada no passado | Média dos últimos 30 dias, a mesma janela do gráfico ao lado |
| Um registro de coleta com data no futuro (2027 no lugar de 2026) **derrubava a média para quase zero** | Datas futuras ficam fora da conta, a tela avisa, e o banco passa a recusá-las |
| Com coleta em alguns dias e estimativa em outros, a tela dizia "Ovos hoje" para um número que vinha das vendas | O estado "coleta + estimativa" é dito com todas as letras |
| Um mês com 1 dúzia vendida e a conta de luz inteira devolvia "R$ 400 por dúzia" e achatava o gráfico dos outros onze meses | Meses de volume baixo ficam de fora da linha de custo, com explicação |
| No Relatórios, o seletor de regime mudava tudo **menos** o bloco da dúzia — dois valores de receita na mesma tela, sem explicação | O bloco diz que sempre usa a data da venda |

### Formulários

| Problema | Como ficou |
|---|---|
| Tocar fora do formulário preenchido **descartava tudo**, sem perguntar | Pergunta antes de descartar |
| "Excluir" fechava o formulário **antes** de perguntar — cancelar já tinha perdido a edição | Pergunta primeiro; cancelar volta para o formulário intacto |
| Apagar a quantidade de ovos e salvar gravava **zero** | Campo vazio é recusado |
| Dois "Enter" seguidos no registro rápido de ovos somavam em cima da mesma leitura | Trava de reentrada + soma feita **dentro do banco** |
| Escolher "Venda de ovos" trocava a unidade de kg para dúzia **em silêncio** — 3 kg viravam 3 dúzias no cálculo | Só ajusta enquanto você não escolher a unidade |
| Trocar a unidade de um produto reinterpretava todas as movimentações antigas, sem aviso | Avisa quantas movimentações mudam de leitura |
| Entrada de estoque sem custo entrava como R$ 0,00 e **derrubava o custo médio pela metade, para sempre** | Custo passou a ser obrigatório na entrada |
| Data de 2062 digitada no lugar de 2026 era aceita; a venda sumia do filtro e parecia não ter salvado | Data futura é recusada na tela e no banco |
| Recebimento podia ser marcado **antes** da data da venda | Recusado |
| E-mail e telefone de cliente não eram validados (o formulário não é um `<form>`, então o navegador nunca checava) | Validados na tela |
| Categoria vinda do banco que não está na lista fixa **apagava o campo** e você tinha que adivinhar | A própria categoria entra como opção |

### Quando alguma coisa dá errado

| Problema | Como ficou |
|---|---|
| Um erro em qualquer tela derrubava o aplicativo inteiro: **tela branca**, sem mensagem e sem saída | Tela de erro com "Recarregar" e "Voltar ao painel" |
| Publicar uma versão nova com o aplicativo aberto quebrava a próxima tela aberta (o arquivo antigo não existe mais) | Tenta de novo e recarrega sozinho |
| `select('*')` trazia no máximo **1000 linhas** e não avisava: passando disso, DRE, gráficos e o próprio backup mostrariam menos do que existe | Leitura paginada, de mil em mil |
| Numa conexão ruim o carregamento **girava para sempre**, sem erro e sem saída | Tempo limite de 25 s com mensagem |
| Duas respostas do servidor podiam chegar fora de ordem e a antiga sobrescrevia a nova — um registro excluído reaparecia | Só a resposta mais recente escreve na tela |
| Erros do banco apareciam em inglês, crus | 30 mensagens traduzidas |
| Um caractere errado no endereço do Supabase **trancava o aplicativo para sempre** | Botão "Trocar endereço/chave" em Ajustes |
| Sair no celular derrubava a sessão do computador no meio de uma edição | Sai só do aparelho em uso |
| `config.js` prometia "edite depois de publicar, sem recompilar" mas estava no cache do aplicativo instalado — a edição não tinha efeito nenhum | Fora do cache, como sempre deveria ter estado |
| Qualquer pessoa que descobrisse o endereço do site podia clicar em "Criar um acesso novo" e ver (e apagar) tudo | O botão está escondido; para liberar, toque três vezes no título da tela de login |

### Uso no celular e acessibilidade

- Alvos de toque abaixo de 44 px (chegava a ter botão de 28 px encostado no
  botão da linha) — todos corrigidos.
- Contraste: `texto azul sobre fundo azul 15%` media 3,94:1 e `verde sobre
  verde` media 4,30:1, abaixo do mínimo de 4,5:1 para texto pequeno — e esse é
  justamente o padrão de selo, aba e chip do sistema inteiro. Foram criadas
  tintas próprias para texto sobre fundo tingido (5,70:1 e 6,05:1). **As cores
  dos gráficos não mudaram**, para não invalidar o teste de daltonismo.
- O traço "—" do DRE estava a 1,97:1 — invisível na prática.
- O diálogo não prendia o Tab: o foco escapava para a página atrás da cortina.
  Agora prende e devolve o foco a quem abriu.
- Um `<button>` dentro de outro `<button>` na tela de Saúde (HTML inválido,
  área de toque imprevisível) — os botões de linha saíram para fora.
- Mensagem de erro de campo não era lida por leitor de tela; agora está ligada
  ao campo por `aria-describedby`.
- A folha "Mais" tinha aparência de diálogo mas não era: Esc não fechava e o
  fundo rolava junto.
- A tabela de custo por dúzia obrigava a rolar de lado no celular; ganhou a
  versão em cartões que todas as outras telas já tinham.

---

## O que o sistema ganhou

### Vender de novo, em um toque

O painel mostra as três vendas que mais se repetem nos últimos 60 dias —
"Dona Marta · 2 dúzias · R$ 16,00 · 6× nos últimos 60 dias". Um toque registra
a venda com a data de hoje, e o aviso que aparece tem **Desfazer**.

Registrar a venda de sempre custava cerca de doze toques.

### O preço que cada cliente paga

Ao escolher o cliente no formulário, aparece "Última venda em 12/08:
**R$ 8,00 a dúzia**" e um botão **Usar**. A lista de clientes mostra o preço de
cada um. Evita o erro clássico de cobrar do vizinho o preço do mês passado.

### Recibo e cobrança no WhatsApp

O telefone do cliente já estava guardado e não servia para nada. Agora:

- ao salvar uma venda de um cliente com telefone, o aviso traz **WhatsApp** e
  abre a conversa com o recibo pronto (data, quantidade, preço, total);
- na ficha do cliente há **Cobrar no WhatsApp** quando existe saldo em aberto.

### Quantos dias o estoque ainda dá

`estoque_minimo` exigia adivinhar o número certo e só avisava quando já tinha
chegado no fundo. Agora o sistema calcula o consumo médio real das saídas dos
últimos 60 dias e transforma em **data**: "Milho: 12 kg — dá para 8 dias, acaba
em 26/08". O que estiver para acabar em 7 dias aparece no painel.

### Ração por dúzia

A ração é o custo que manda numa criação de poedeiras. O sistema já tinha o
dinheiro (categoria Ração) e os quilos (saídas de estoque) e nunca dividia um
pelo outro. O painel da dúzia passou a mostrar **R$ por dúzia**, **kg por
dúzia**, **g por ave por dia** e o **% que a ração representa no custo**.

Acima de 140 g por ave por dia o sistema avisa: normalmente é desperdício no
comedouro, ração molhada ou visita de roedores.

### Estou melhor que no mês passado?

Os cartões do painel passaram a trazer a comparação: "R$ 116,00 · −34% vs
julho". Era uma pergunta que exigia conta na mão em duas telas.

### Desfazer a baixa do mês

A baixa em lote do "A Receber" some com as vendas da tela e desfazer na mão
exigia achar cada uma em Lançamentos. O estorno já existia no código e nunca
tinha sido ligado a botão nenhum — agora é o **Desfazer** do aviso.

### Repetir e nova venda

Cada linha de Lançamentos tem o botão **repetir** (⟳), que abre o formulário
preenchido com a data de hoje. E o painel ganhou botão de **nova venda**, já
como venda de ovos em dúzia.

---

## Atenção: rode o `supabase/03_melhorias.sql`

É um arquivo novo e **não apaga nada** — pode rodar quantas vezes quiser.
No painel do Supabase: **SQL Editor → New query → colar tudo → Run**.

Ele instala:

1. a soma da coleta de ovos **dentro do banco** (dois aparelhos registrando o
   mesmo dia deixavam de somar: 12 + 8 terminava em 20 em vez de 40);
2. os índices que faltavam nas colunas que o sistema ordena em toda abertura;
3. a recusa de datas no futuro;
4. custo obrigatório na entrada de estoque.

Sem ele o sistema continua funcionando — a soma cai no caminho antigo.

E confira, no painel: **Authentication → Sign In / Providers →
"Allow new users to sign up"** precisa estar **desligado**.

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

## Ovos estimados pelas vendas

Como não há contagem de coleta registrada, os cartões de ovos e a taxa de
postura são **estimados a partir das vendas**: cada dúzia vendida vira 12 ovos.
São 438 ovos desde 02/07, uma média de 9,3 por dia, o que dá 44,4% de postura
para as 21 aves.

Duas coisas a saber sobre esse número:

1. Ele conta o ovo **vendido**, não o colhido. O que você consome em casa, dá de
   presente ou perde por quebra fica de fora — então a postura real é igual ou
   **maior** do que a mostrada.
2. Como a venda acontece a cada dois ou três dias, o número diário oscila. Por
   isso, em modo estimativa, o painel mostra **"Ovos no mês"** e **"Média por
   dia"** em vez de "Ovos hoje", que ficaria zerado quase sempre.

Onde o valor é estimado, a tela diz isso explicitamente.

**Se você registrar a coleta de um dia, aquele dia passa a usar o número real** —
a estimativa vale só para os dias sem registro. Com a coleta registrada, o
sistema também passa a mostrar a diferença entre produzido e vendido.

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
npm test          # 81 verificações dos cálculos contra os dados reais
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
supabase/
  03_melhorias.sql   soma atômica, índices e restrições (rodar depois)
testes/
  calculos.test.ts   os 81 testes
  simulador/         simulador do Supabase + captura de telas
```

As datas circulam sempre como texto `AAAA-MM-DD` e **nunca** passam por
`new Date('2026-08-17')` — no fuso do Brasil isso volta um dia. Há teste
cobrindo isso.

### Verificação visual

```bash
npx vite build --config testes/simulador/vite.config.ts
node testes/simulador/capturar.mjs
node testes/simulador/conferir-valor.mjs   # o bug do valor, no navegador
```

Renderiza o app real com os dados reais em três larguras de tela, tira print de
cada página e reprova automaticamente se houver estouro horizontal, alvo de
toque menor que o mínimo ou erro de JavaScript.

Há também `testes/simulador/exportacao.mjs`, que baixa as planilhas pelo
navegador de verdade para conferir que as células saem como número.

### Aviso sobre dados no repositório

`supabase/02_dados.sql` e `testes/dados-reais.json` contêm os lançamentos
financeiros reais. Se subir para o GitHub, **use repositório privado**.
