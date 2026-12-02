-- "Não haverá aula": mesmo registro de trocas_sala (aula + data + períodos),
-- marcado como cancelamento e sem destino (predio_destino/sala_destino = '').
-- Aparece onde as trocas aparecem e vale só para aquela data.
ALTER TABLE trocas_sala ADD COLUMN IF NOT EXISTS cancelada BOOLEAN NOT NULL DEFAULT false;
