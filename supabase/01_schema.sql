-- ============================================================================
--  Sistema de Controle de Galinhas — Schema Postgres (Supabase)
--  Execute este arquivo INTEIRO no SQL Editor do Supabase, uma única vez.
-- ============================================================================
--  Correções de bug já embutidas no schema (ver ANALISE):
--   §5.1  producao_ovos.data UNIQUE  -> impossível duplicar dia
--   §5.4  datas em tipo DATE nativo  -> impossível gravar "02/02/2026"
--   §5.5  lancamentos.cliente_id FK  -> vínculo real com cliente
--   §5.6  valor_total permite 0      -> CHECK (valor_total >= 0)
--   §5.11 unidade fixa por produto   -> estoque_produtos.unidade
--   §5.3  saude.concluida            -> vencidas aparecem até serem concluídas
--   NOVO  despesa nunca tem baixa    -> trigger marca como paga na data
-- ============================================================================

-- ─── Limpeza (seguro reexecutar) ────────────────────────────────────────────
drop view  if exists vw_dre                cascade;
drop view  if exists vw_estoque_saldo      cascade;
drop table if exists lancamentos           cascade;
drop table if exists estoque_mov           cascade;
drop table if exists estoque_produtos      cascade;
drop table if exists producao_ovos         cascade;
drop table if exists saude                 cascade;
drop table if exists lotes                 cascade;
drop table if exists clientes              cascade;
drop table if exists config                cascade;

-- ─── CLIENTES ───────────────────────────────────────────────────────────────
create table clientes (
  id          bigserial primary key,
  nome        text not null,
  telefone    text,
  email       text,
  endereco    text,
  observacoes text,
  created_at  timestamptz not null default now()
);
create index idx_clientes_nome on clientes (nome);

-- ─── LOTES DE AVES ──────────────────────────────────────────────────────────
create table lotes (
  id             bigserial primary key,
  nome           text not null,
  raca           text,
  quantidade     integer not null default 1 check (quantidade >= 0),
  data_entrada   date not null,
  status         text not null default 'Ativa' check (status in ('Ativa','Vendida','Morta')),
  custo_unitario numeric(12,2) check (custo_unitario >= 0),
  observacoes    text,
  created_at     timestamptz not null default now()
);

-- ─── LANÇAMENTOS ────────────────────────────────────────────────────────────
create table lancamentos (
  id                bigserial primary key,
  data              date not null,
  tipo              text not null check (tipo in ('Receita','Despesa')),
  categoria         text not null check (length(trim(categoria)) > 0),
  descricao         text,
  cliente_id        bigint references clientes(id) on delete set null,
  quantidade        numeric(14,3) check (quantidade >= 0),
  unidade           text,
  valor_unitario    numeric(14,4) check (valor_unitario >= 0),
  valor_total       numeric(14,2) not null check (valor_total >= 0),   -- §5.6: 0 é válido
  forma_pagamento   text,
  observacoes       text,
  -- Recebimento: só faz sentido para RECEITA.
  -- Despesa é sempre paga na data do lançamento (garantido pelo trigger abaixo).
  recebido          boolean not null default false,
  data_recebimento  date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint chk_recebido_coerente check (
    (recebido = true  and data_recebimento is not null) or
    (recebido = false and data_recebimento is null)
  )
);
create index idx_lanc_data      on lancamentos (data);
create index idx_lanc_tipo_data on lancamentos (tipo, data);
create index idx_lanc_pendente  on lancamentos (recebido) where recebido = false;
create index idx_lanc_cliente   on lancamentos (cliente_id);

-- Trigger: DESPESA é sempre paga na própria data. Nunca entra em "A Receber".
create or replace function fn_lancamento_normaliza() returns trigger
language plpgsql as $$
begin
  if new.tipo = 'Despesa' then
    new.recebido         := true;
    new.data_recebimento := new.data;
  elsif new.recebido = false then
    new.data_recebimento := null;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger trg_lancamento_normaliza
  before insert or update on lancamentos
  for each row execute function fn_lancamento_normaliza();

-- ─── PRODUÇÃO DE OVOS ───────────────────────────────────────────────────────
-- §5.1: UNIQUE(data) torna impossível ter dois registros no mesmo dia,
--       que era a causa do gráfico divergir do cartão.
create table producao_ovos (
  id          bigserial primary key,
  data        date not null unique,
  quantidade  integer not null check (quantidade >= 0),
  lote_id     bigint references lotes(id) on delete set null,
  observacoes text,
  created_at  timestamptz not null default now()
);
create index idx_prod_data on producao_ovos (data desc);

-- ─── ESTOQUE ────────────────────────────────────────────────────────────────
-- §5.11: a unidade pertence ao PRODUTO, não à movimentação.
--        Assim é impossível o mesmo produto se dividir em "kg" e "saco".
create table estoque_produtos (
  id             bigserial primary key,
  nome           text not null unique,
  categoria      text,
  unidade        text not null,
  estoque_minimo numeric(14,3) default 0 check (estoque_minimo >= 0),
  created_at     timestamptz not null default now()
);

create table estoque_mov (
  id             bigserial primary key,
  produto_id     bigint not null references estoque_produtos(id) on delete cascade,
  data           date not null,
  tipo           text not null check (tipo in ('Entrada','Saída')),
  quantidade     numeric(14,3) not null check (quantidade > 0),
  custo_unitario numeric(14,4) check (custo_unitario >= 0),
  lancamento_id  bigint references lancamentos(id) on delete set null,
  observacoes    text,
  created_at     timestamptz not null default now()
);
create index idx_mov_produto on estoque_mov (produto_id, data desc);

-- Saldo real + valor real do que está em estoque (custo médio das entradas),
-- em vez do "total histórico comprado" que a versão antiga mostrava.
create view vw_estoque_saldo as
select
  p.id,
  p.nome,
  p.categoria,
  p.unidade,
  p.estoque_minimo,
  coalesce(sum(case when m.tipo = 'Entrada' then m.quantidade else -m.quantidade end), 0) as saldo,
  case
    when coalesce(sum(case when m.tipo = 'Entrada' then m.quantidade else 0 end), 0) > 0
    then round(
      coalesce(sum(case when m.tipo = 'Entrada' then m.quantidade * coalesce(m.custo_unitario,0) else 0 end), 0)
      / sum(case when m.tipo = 'Entrada' then m.quantidade else 0 end), 4)
    else 0
  end as custo_medio
from estoque_produtos p
left join estoque_mov m on m.produto_id = p.id
group by p.id, p.nome, p.categoria, p.unidade, p.estoque_minimo;

-- ─── SAÚDE ──────────────────────────────────────────────────────────────────
-- §5.3: 'concluida' permite que uma aplicação vencida continue aparecendo
--       como atrasada até ser efetivamente feita.
create table saude (
  id                bigserial primary key,
  data              date not null,
  tipo              text,
  produto           text,
  lote_id           bigint references lotes(id) on delete set null,
  quantidade_aves   integer check (quantidade_aves >= 0),
  custo             numeric(12,2) check (custo >= 0),
  proxima_aplicacao date,
  concluida         boolean not null default false,
  observacoes       text,
  created_at        timestamptz not null default now()
);
create index idx_saude_prox on saude (proxima_aplicacao) where concluida = false;

-- ─── CONFIGURAÇÕES ──────────────────────────────────────────────────────────
create table config (
  chave text primary key,
  valor text
);

-- ─── SEGURANÇA (RLS) ────────────────────────────────────────────────────────
-- Acesso compartilhado: qualquer usuário autenticado DESTE projeto vê os
-- mesmos dados. Visitante não autenticado não vê nada.
-- IMPORTANTE: depois de criar as contas, desative a auto-inscrição em
-- Authentication > Sign In / Providers > "Allow new users to sign up".
do $$
declare t text;
begin
  foreach t in array array['clientes','lotes','lancamentos','producao_ovos',
                           'estoque_produtos','estoque_mov','saude','config']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists p_auth_all on %I', t);
    execute format(
      'create policy p_auth_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- A view herda a segurança das tabelas base.
alter view vw_estoque_saldo set (security_invoker = on);

-- ─── CATEGORIAS PADRÃO (para os selects e para o DRE) ────────────────────────
insert into config (chave, valor) values
  ('categorias_receita',
   'Venda de ovos|Venda de galinhas/aves|Outras receitas'),
  ('categorias_despesa',
   'Ração|Embalagens/Bandejas|Transporte/Entrega|Água/Luz|Manutenção/Equipamentos|Saúde/Vacinas/Vermífugo|Compra de aves|Impostos/Taxas|Outras despesas'),
  ('unidades',       'unidade|dúzia|ovo|kg|saco|caixa|litro'),
  ('formas_pagamento','Dinheiro|Pix|Cartão|Boleto|Transferência')
on conflict (chave) do update set valor = excluded.valor;
