-- Aviso opcional da troca de sala (ex.: "Ponto de encontro na Panvel"): sai em
-- destaque no cartaz impresso e aparece nos detalhes da troca. Diferente de
-- `motivo`, que é controle interno e não sai no cartaz.
ALTER TABLE trocas_sala ADD COLUMN IF NOT EXISTS aviso TEXT;
