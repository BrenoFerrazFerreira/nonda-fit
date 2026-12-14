-- 0004_login.sql — login próprio (e-mail + senha), sessões e proteção contra força bruta.
-- Não há cadastro público: as senhas são definidas pelo script scripts/set-password.ts.

-- Formato: 'pbkdf2-sha256$<iteracoes>$<salt_base64>$<hash_base64>'
ALTER TABLE usuarios ADD COLUMN senha_hash TEXT;

CREATE TABLE sessoes_login (
  token_hash    TEXT PRIMARY KEY,           -- SHA-256 (hex) do token do cookie; o token puro nunca vai pro banco
  usuario_id    INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expira_em     TEXT NOT NULL,
  ultimo_uso    TEXT,
  dispositivo   TEXT                        -- user-agent resumido, para a lista "sessões ativas"
);
CREATE INDEX idx_sessoes_login_usuario ON sessoes_login(usuario_id);
CREATE INDEX idx_sessoes_login_expira ON sessoes_login(expira_em);

CREATE TABLE tentativas_login (
  chave          TEXT PRIMARY KEY,          -- 'email:<email>' ou 'ip:<ip>'
  falhas         INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate  TEXT,
  atualizado_em  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
