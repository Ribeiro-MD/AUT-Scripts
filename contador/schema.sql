-- uma linha por execução do script; o total de um site é a soma das suas linhas
CREATE TABLE IF NOT EXISTS sessoes (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  browser TEXT, -- chromium ou firefox
  total INTEGER NOT NULL,
  ultima INTEGER NOT NULL
);
