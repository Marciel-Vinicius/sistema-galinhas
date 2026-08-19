-- ============================================================================
--  03_melhorias.sql  —  correções e melhorias do banco
--
--  SEGURO: este arquivo NÃO apaga nada. Pode rodar quantas vezes quiser.
--  (Diferente do 01_schema.sql, que começa com DROP TABLE e é só para
--   instalar do zero.)
--
--  Como rodar: painel do Supabase -> SQL Editor -> cole tudo -> Run.
-- ============================================================================

begin;

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Soma da coleta de ovos feita DENTRO do banco
--
--    Antes o aplicativo lia a quantidade do dia, somava no navegador e
--    gravava de volta. Dois aparelhos registrando o mesmo dia ao mesmo tempo
--    liam o mesmo número e um sobrescrevia o outro: 12 + 8 terminava em 20
--    em vez de 40. Aqui a soma é atômica — o banco resolve o conflito.
-- ────────────────────────────────────────────────────────────────────────────
create or replace function somar_producao(p_data date, p_quantidade integer)
returns void
language sql
security invoker
set search_path = public
as $$
  insert into producao_ovos (data, quantidade)
  values (p_data, p_quantidade)
  on conflict (data) do update
    set quantidade = producao_ovos.quantidade + excluded.quantidade;
$$;

grant execute on function somar_producao(date, integer) to authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Índices que faltavam
--
--    O aplicativo ordena por estas colunas em toda abertura. Sem índice o
--    Postgres varre a tabela inteira e ordena na memória — no plano grátis do
--    Supabase isso aparece como "o app demora para abrir".
-- ────────────────────────────────────────────────────────────────────────────
create index if not exists idx_lotes_entrada on lotes (data_entrada desc);
create index if not exists idx_saude_data on saude (data desc);
create index if not exists idx_mov_data on estoque_mov (data desc, id desc);
create index if not exists idx_lanc_data_id on lancamentos (data desc, id desc);
create index if not exists idx_lanc_recebimento on lancamentos (data_recebimento)
  where data_recebimento is not null;
create index if not exists idx_lanc_cliente on lancamentos (cliente_id)
  where cliente_id is not null;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Datas no futuro
--
--    "2027" digitado no lugar de "2026" era aceito sem reclamar. O lançamento
--    sumia do filtro "este mês" e a média de ovos por dia despencava, porque
--    a janela de cálculo era esticada até a data errada.
--
--    Vai por gatilho, e não por CHECK: o Postgres não aceita `current_date`
--    dentro de um CHECK (a expressão precisa ser imutável).
--    A folga de 1 dia cobre a diferença de fuso do aparelho.
-- ────────────────────────────────────────────────────────────────────────────
create or replace function barrar_data_futura()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.data > current_date + 1 then
    raise exception 'data_no_futuro: a data % está no futuro', new.data
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists trg_lanc_data_futura on lancamentos;
create trigger trg_lanc_data_futura
  before insert or update of data on lancamentos
  for each row execute function barrar_data_futura();

drop trigger if exists trg_producao_data_futura on producao_ovos;
create trigger trg_producao_data_futura
  before insert or update of data on producao_ovos
  for each row execute function barrar_data_futura();

drop trigger if exists trg_mov_data_futura on estoque_mov;
create trigger trg_mov_data_futura
  before insert or update of data on estoque_mov
  for each row execute function barrar_data_futura();

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Custo unitário obrigatório na ENTRADA de estoque
--
--    Uma entrada sem custo entrava como R$ 0,00 no numerador do custo médio,
--    mas a quantidade contava no denominador: 100 kg a R$ 2,00 mais 100 kg
--    "sem preço" davam custo médio de R$ 1,00/kg para sempre.
--
--    NOT VALID: vale para o que for gravado daqui em diante e não recusa
--    linhas antigas que já estejam sem custo.
-- ────────────────────────────────────────────────────────────────────────────
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_mov_entrada_tem_custo') then
    alter table estoque_mov
      add constraint chk_mov_entrada_tem_custo
      check (tipo <> 'Entrada' or custo_unitario is not null) not valid;
  end if;
end $$;

commit;

-- ============================================================================
--  DEPOIS DE RODAR ESTE ARQUIVO, CONFIRA NO PAINEL:
--
--  Authentication -> Sign In / Providers -> "Allow new users to sign up"
--  precisa estar DESLIGADO.
--
--  Por quê: as políticas de segurança liberam tudo para qualquer usuário
--  autenticado (não há dono por linha). Com o cadastro aberto, qualquer
--  pessoa que descobrisse o endereço do site poderia criar uma conta e
--  passaria a ver — e apagar — todos os seus lançamentos e clientes.
--  Depois de desligar, contas novas só podem ser criadas por você, em
--  Authentication -> Users -> Add user.
-- ============================================================================
