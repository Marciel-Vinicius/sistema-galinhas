#!/usr/bin/env python3
"""
Lê o galinhas.db (SQLite do app antigo) e gera o SQL de migração para o Postgres.

Correções aplicadas durante a conversão:
  §5.4  datas em DD/MM/AAAA -> DATE ISO            (ex.: lote '02/02/2026')
  §5.12 forma de pagamento normalizada             (pix/PIX/Pix -> Pix)
        categoria vazia em receita de venda de ovos -> 'Venda de ovos'
        strings vazias -> NULL
  NOVO  despesa entra como paga na própria data (o trigger do banco garante)
"""
import sqlite3, sys, re
from datetime import datetime

DB = sys.argv[1] if len(sys.argv) > 1 else "galinhas.db"
OUT = sys.argv[2] if len(sys.argv) > 2 else "02_dados.sql"

relatorio = []


def q(v):
    """Literal SQL seguro."""
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    s = str(v).strip()
    if s == "":
        return "null"
    return "'" + s.replace("'", "''") + "'"


def data_iso(v, contexto=""):
    """Converte qualquer formato conhecido para AAAA-MM-DD. Corrige o §5.4."""
    if v is None or str(v).strip() == "":
        return None
    s = str(v).strip()[:10]
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d/%m/%y", "%Y/%m/%d"):
        try:
            iso = datetime.strptime(s, fmt).strftime("%Y-%m-%d")
            if fmt != "%Y-%m-%d":
                relatorio.append(f"  data corrigida {contexto}: {s!r} -> {iso}")
            return iso
        except ValueError:
            continue
    relatorio.append(f"  !! data ilegível {contexto}: {s!r} (migrada como nula)")
    return None


PAGAMENTOS = {"pix": "Pix", "dinheiro": "Dinheiro", "cartao": "Cartão",
              "cartão": "Cartão", "boleto": "Boleto",
              "transferencia": "Transferência", "transferência": "Transferência"}


def pagamento(v):
    if not v:
        return None
    k = str(v).strip().lower()
    novo = PAGAMENTOS.get(k, str(v).strip())
    if novo != str(v).strip():
        relatorio.append(f"  pagamento normalizado: {v!r} -> {novo!r}")
    return novo


def limpo(v):
    if v is None:
        return None
    s = str(v).strip()
    return s if s else None


con = sqlite3.connect(DB)
con.row_factory = sqlite3.Row
try:
    con.execute("PRAGMA wal_checkpoint(TRUNCATE)")
except sqlite3.Error:
    pass

L = ["-- ============================================================",
     "--  Migração dos dados do app antigo (galinhas.db)",
     f"--  Gerado automaticamente por gerar_migracao.py",
     "--  Execute DEPOIS de 01_schema.sql",
     "-- ============================================================",
     "begin;", ""]

# ─── CLIENTES ────────────────────────────────────────────────────────────────
clientes = con.execute("SELECT * FROM clientes ORDER BY id").fetchall()
if clientes:
    L.append("-- clientes")
    for r in clientes:
        L.append(
            "insert into clientes (id,nome,telefone,email,endereco,observacoes) values "
            f"({r['id']},{q(r['nome'])},{q(limpo(r['telefone']))},{q(limpo(r['email']))},"
            f"{q(limpo(r['endereco']))},{q(limpo(r['observacoes']))});")
    L.append("")

# ─── LOTES ───────────────────────────────────────────────────────────────────
lotes = con.execute("SELECT * FROM aves ORDER BY id").fetchall()
if lotes:
    L.append("-- lotes de aves")
    for r in lotes:
        d = data_iso(r["data_entrada"], f"lote #{r['id']} '{r['lote']}'")
        if d is None:
            d = "1970-01-01"
            relatorio.append(f"  !! lote #{r['id']} ficou sem data — usei 1970-01-01, ajuste no app")
        st = r["status"] if r["status"] in ("Ativa", "Vendida", "Morta") else "Ativa"
        L.append(
            "insert into lotes (id,nome,raca,quantidade,data_entrada,status,custo_unitario,observacoes) values "
            f"({r['id']},{q(limpo(r['lote']) or 'Lote ' + str(r['id']))},{q(limpo(r['raca']))},"
            f"{int(r['quantidade'] or 1)},'{d}',{q(st)},{q(r['custo_unitario'])},{q(limpo(r['observacoes']))});")
    L.append("")

# ─── LANÇAMENTOS ─────────────────────────────────────────────────────────────
lancs = con.execute("SELECT * FROM lancamentos ORDER BY id").fetchall()
if lancs:
    L.append("-- lançamentos")
    L.append("--   Despesa: o trigger do banco marca como paga na data do lançamento.")
    L.append("--   Receita: mantém o recebimento como estava.")
    for r in lancs:
        d = data_iso(r["data"], f"lançamento #{r['id']}")
        if d is None:
            relatorio.append(f"  !! lançamento #{r['id']} sem data válida — PULADO")
            continue

        tipo = r["tipo"] if r["tipo"] in ("Receita", "Despesa") else "Despesa"
        cat = limpo(r["categoria"])
        if not cat:
            # §análise: lançamento sem categoria ficaria invisível no DRE
            cat = "Venda de ovos" if tipo == "Receita" else "Outras despesas"
            relatorio.append(
                f"  categoria vazia no lançamento #{r['id']} "
                f"({d}, {tipo}, R$ {r['valor_considerado']:.2f}) -> {cat!r}")

        if tipo == "Despesa":
            recebido, drec = "true", f"'{d}'"       # pago na data
        else:
            rec_ok = (r["status"] == "Recebido")
            drec_iso = data_iso(r["data_recebimento"], f"recebimento #{r['id']}") if rec_ok else None
            if rec_ok and not drec_iso:
                drec_iso = d
            recebido = "true" if rec_ok else "false"
            drec = f"'{drec_iso}'" if rec_ok else "null"

        L.append(
            "insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,"
            "valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values "
            f"({r['id']},'{d}',{q(tipo)},{q(cat)},{q(limpo(r['descricao']))},"
            f"{q(r['quantidade'])},{q(limpo(r['unidade']))},{q(r['valor_unitario'])},"
            f"{r['valor_considerado']:.2f},{q(pagamento(r['forma_pagamento']))},"
            f"{q(limpo(r['observacoes']))},{recebido},{drec});")
    L.append("")

# ─── PRODUÇÃO (soma duplicatas do banco antigo — §5.1) ───────────────────────
prod = con.execute("SELECT * FROM producao_ovos ORDER BY data, id").fetchall()
if prod:
    agrupado, obs_por_dia = {}, {}
    for r in prod:
        d = data_iso(r["data"], f"produção #{r['id']}")
        if not d:
            continue
        if d in agrupado:
            relatorio.append(f"  produção duplicada em {d} somada "
                             f"({agrupado[d]} + {r['quantidade']} = {agrupado[d] + r['quantidade']})")
        agrupado[d] = agrupado.get(d, 0) + int(r["quantidade"] or 0)
        if limpo(r["observacoes"]):
            obs_por_dia.setdefault(d, []).append(limpo(r["observacoes"]))
    L.append("-- produção de ovos (registros do mesmo dia foram somados)")
    for d in sorted(agrupado):
        obs = " | ".join(obs_por_dia.get(d, [])) or None
        L.append(f"insert into producao_ovos (data,quantidade,observacoes) values "
                 f"('{d}',{agrupado[d]},{q(obs)});")
    L.append("")

# ─── ESTOQUE (produto ganha unidade única — §5.11) ───────────────────────────
est = con.execute("SELECT * FROM estoque ORDER BY id").fetchall()
if est:
    produtos, conflitos = {}, set()
    for r in est:
        nome = limpo(r["produto"])
        if not nome:
            continue
        un = limpo(r["unidade"]) or "unidade"
        if nome in produtos and produtos[nome]["unidade"] != un:
            conflitos.add(nome)
        else:
            produtos.setdefault(nome, {"unidade": un, "categoria": limpo(r["categoria"])})
    for n in conflitos:
        relatorio.append(f"  !! produto {n!r} tinha unidades diferentes; "
                         f"unifiquei em {produtos[n]['unidade']!r} — confira as quantidades")
    L.append("-- estoque: produtos")
    idx = {}
    for i, (nome, meta) in enumerate(sorted(produtos.items()), start=1):
        idx[nome] = i
        L.append(f"insert into estoque_produtos (id,nome,categoria,unidade) values "
                 f"({i},{q(nome)},{q(meta['categoria'])},{q(meta['unidade'])});")
    L.append("-- estoque: movimentações")
    for r in est:
        nome = limpo(r["produto"])
        d = data_iso(r["data"], f"estoque #{r['id']}")
        if not nome or not d:
            continue
        tipo = "Entrada" if r["tipo"] == "Entrada" else "Saída"
        qtd = abs(float(r["quantidade"] or 0))
        if qtd == 0:
            continue
        L.append("insert into estoque_mov (produto_id,data,tipo,quantidade,custo_unitario,observacoes) values "
                 f"({idx[nome]},'{d}',{q(tipo)},{qtd},{q(r['custo_unitario'])},{q(limpo(r['observacoes']))});")
    L.append("")

# ─── SAÚDE ───────────────────────────────────────────────────────────────────
sau = con.execute("SELECT * FROM saude ORDER BY id").fetchall()
if sau:
    L.append("-- saúde / vacinas")
    for r in sau:
        d = data_iso(r["data"], f"saúde #{r['id']}")
        if not d:
            continue
        prox = data_iso(r["proxima_aplicacao"], f"próx. aplicação #{r['id']}")
        L.append("insert into saude (id,data,tipo,produto,quantidade_aves,custo,proxima_aplicacao,observacoes) values "
                 f"({r['id']},'{d}',{q(limpo(r['tipo']))},{q(limpo(r['produto']))},"
                 f"{q(r['quantidade_aves'])},{q(r['custo'])},"
                 f"{('%s' % q(prox))},{q(limpo(r['observacoes']))});")
    L.append("")

# ─── Sequências ──────────────────────────────────────────────────────────────
L += ["-- realinha os contadores de id",
      "select setval(pg_get_serial_sequence('clientes','id'),          coalesce((select max(id) from clientes),1),          (select count(*)>0 from clientes));",
      "select setval(pg_get_serial_sequence('lotes','id'),             coalesce((select max(id) from lotes),1),             (select count(*)>0 from lotes));",
      "select setval(pg_get_serial_sequence('lancamentos','id'),       coalesce((select max(id) from lancamentos),1),       (select count(*)>0 from lancamentos));",
      "select setval(pg_get_serial_sequence('producao_ovos','id'),     coalesce((select max(id) from producao_ovos),1),     (select count(*)>0 from producao_ovos));",
      "select setval(pg_get_serial_sequence('estoque_produtos','id'),  coalesce((select max(id) from estoque_produtos),1),  (select count(*)>0 from estoque_produtos));",
      "select setval(pg_get_serial_sequence('estoque_mov','id'),       coalesce((select max(id) from estoque_mov),1),       (select count(*)>0 from estoque_mov));",
      "select setval(pg_get_serial_sequence('saude','id'),             coalesce((select max(id) from saude),1),             (select count(*)>0 from saude));",
      "", "commit;"]

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(L) + "\n")

print(f"SQL gerado em {OUT}")
print(f"  clientes:{len(clientes)}  lotes:{len(lotes)}  lançamentos:{len(lancs)}  "
      f"produção:{len(prod)}  estoque:{len(est)}  saúde:{len(sau)}")
if relatorio:
    print("\nAjustes feitos na conversão:")
    for r in relatorio:
        print(r)
else:
    print("\nNenhum ajuste necessário.")
