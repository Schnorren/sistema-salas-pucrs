-- Registros do Mural em datas avulsas ("3/12, 10/12 e 17/12") e aviso geral
-- ligado a uma aula ou evento. Aditiva e idempotente.
--   datas  datas em que o registro vale, quando não é uma data só nem toda semana.
--          Evento que ainda não está na grade (aula_chave nulo) usa sempre datas.
--          data_prevista = primeira e data_fim = última (o encerramento automático
--          olha data_fim). null = formato de antes (data_prevista/data_fim/recorrente).
-- O aviso geral ligado a aula/evento reaproveita sala_id, disciplina (nome da aula
-- ou do evento), periodo, aula_chave, data_prevista, data_fim e recorrente.
-- RLS: a avisos_select por prédio (rls_policies.sql) já cobre a coluna nova.
alter table public.avisos add column if not exists datas date[];
