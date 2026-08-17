-- ============================================================
--  Migração dos dados do app antigo (galinhas.db)
--  Gerado automaticamente por gerar_migracao.py
--  Execute DEPOIS de 01_schema.sql
-- ============================================================
begin;

-- lotes de aves
insert into lotes (id,nome,raca,quantidade,data_entrada,status,custo_unitario,observacoes) values (1,'poedeira','poediera',21,'2026-02-02','Ativa',21.0,null);

-- lançamentos
--   Despesa: o trigger do banco marca como paga na data do lançamento.
--   Receita: mantém o recebimento como estava.
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (1,'2026-02-07','Despesa','Compra de aves','Compra de galinhas',21.0,'unidade',21.0,441.00,'Cartão',null,true,'2026-02-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (2,'2026-02-07','Despesa','Manutenção/Equipamentos','Compra de bebedouros',2.0,'unidade',26.0,52.00,'Cartão',null,true,'2026-02-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (3,'2026-02-07','Despesa','Ração','Compra de concentrado',1.0,'unidade',26.0,26.00,'Cartão',null,true,'2026-02-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (4,'2026-02-07','Despesa','Ração','Compra de quirela',15.0,'kg',2.2,33.00,'Cartão',null,true,'2026-02-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (5,'2026-02-07','Despesa','Água/Luz','Compra de lampadas',1.0,'unidade',132.3,132.30,'Cartão',null,true,'2026-02-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (6,'2026-02-28','Despesa','Ração','Compra de quirela',1.0,'unidade',151.0,151.00,'Pix',null,true,'2026-02-28');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (7,'2026-03-21','Despesa','Ração','Compra de milho',1.0,'unidade',75.0,75.00,'Pix',null,true,'2026-03-21');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (8,'2026-03-21','Despesa','Manutenção/Equipamentos','Compra de bebedouros automaticos',1.0,'unidade',100.0,100.00,'Pix',null,true,'2026-03-21');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (9,'2026-04-16','Despesa','Ração','Compra de milho',100.0,'kg',1.0,100.00,'Pix',null,true,'2026-04-16');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (10,'2026-04-22','Despesa','Ração','Compra de postura',1.0,'unidade',63.75,63.75,'Pix',null,true,'2026-04-22');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (11,'2026-04-22','Despesa','Ração','Compra de postura engorda',1.0,'unidade',70.75,70.75,'Pix',null,true,'2026-04-22');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (12,'2026-05-15','Despesa','Manutenção/Equipamentos','COMPRA DE COMEDOURO',1.0,'unidade',50.0,50.00,'Pix',null,true,'2026-05-15');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (13,'2026-06-11','Despesa','Ração','Compra de milho',1.0,'unidade',200.0,200.00,'Pix',null,true,'2026-06-11');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (14,'2026-06-15','Despesa','Ração','Compra de postura',1.0,'unidade',78.0,78.00,'Cartão',null,true,'2026-06-15');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (15,'2026-07-02','Receita','Venda de ovos',null,5.5,'dúzia',8.0,44.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (16,'2026-07-04','Despesa','Outras despesas','camera',1.0,'unidade',105.0,105.00,'Dinheiro',null,true,'2026-07-04');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (17,'2026-07-06','Receita','Venda de ovos',null,1.5,'dúzia',8.0,12.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (18,'2026-07-07','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (19,'2026-07-09','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (20,'2026-07-11','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (21,'2026-07-13','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (22,'2026-07-18','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (23,'2026-07-20','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (24,'2026-07-20','Despesa','Ração',null,2.0,'unidade',66.0,132.00,'Cartão',null,true,'2026-07-20');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (25,'2026-07-21','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (26,'2026-07-27','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (27,'2026-07-28','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (28,'2026-07-31','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (29,'2026-08-03','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (30,'2026-08-04','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (31,'2026-08-07','Receita','Venda de ovos',null,2.0,'dúzia',8.0,16.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (32,'2026-08-07','Despesa','Ração',null,2.0,'unidade',66.0,132.00,'Dinheiro',null,true,'2026-08-07');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (33,'2026-08-10','Receita','Venda de ovos',null,3.0,'dúzia',8.0,24.00,'Dinheiro',null,true,'2026-08-10');
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (34,'2026-08-13','Receita','Venda de ovos',null,3.0,'dúzia',8.0,24.00,'Dinheiro',null,false,null);
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (35,'2026-08-14','Receita','Venda de ovos',null,1.0,'dúzia',8.0,8.00,'Dinheiro',null,false,null);
insert into lancamentos (id,data,tipo,categoria,descricao,quantidade,unidade,valor_unitario,valor_total,forma_pagamento,observacoes,recebido,data_recebimento) values (36,'2026-08-17','Receita','Venda de ovos',null,2.5,'dúzia',8.0,20.00,'Dinheiro',null,false,null);

-- realinha os contadores de id
select setval(pg_get_serial_sequence('clientes','id'),          coalesce((select max(id) from clientes),1),          (select count(*)>0 from clientes));
select setval(pg_get_serial_sequence('lotes','id'),             coalesce((select max(id) from lotes),1),             (select count(*)>0 from lotes));
select setval(pg_get_serial_sequence('lancamentos','id'),       coalesce((select max(id) from lancamentos),1),       (select count(*)>0 from lancamentos));
select setval(pg_get_serial_sequence('producao_ovos','id'),     coalesce((select max(id) from producao_ovos),1),     (select count(*)>0 from producao_ovos));
select setval(pg_get_serial_sequence('estoque_produtos','id'),  coalesce((select max(id) from estoque_produtos),1),  (select count(*)>0 from estoque_produtos));
select setval(pg_get_serial_sequence('estoque_mov','id'),       coalesce((select max(id) from estoque_mov),1),       (select count(*)>0 from estoque_mov));
select setval(pg_get_serial_sequence('saude','id'),             coalesce((select max(id) from saude),1),             (select count(*)>0 from saude));

commit;
