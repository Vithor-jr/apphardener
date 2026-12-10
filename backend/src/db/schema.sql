-- Esquema idempotente: executado na inicialização da API.
CREATE TABLE IF NOT EXISTS users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  email           text NOT NULL UNIQUE,
  password_hash   text NOT NULL,
  failed_attempts int  NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  token_version   int  NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text NOT NULL DEFAULT '',
  url              text NOT NULL DEFAULT '',
  stack            text NOT NULL DEFAULT '',
  environment      text NOT NULL CHECK (environment IN ('development','staging','production')),
  exposure         text NOT NULL CHECK (exposure IN ('public','internal','restricted')),
  data_sensitivity text NOT NULL CHECK (data_sensitivity IN ('low','medium','high')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_applications_owner ON applications(owner_id);

CREATE TABLE IF NOT EXISTS components (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id   uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  type             text NOT NULL CHECK (type IN ('endpoint','service')),
  name             text NOT NULL,
  address          text NOT NULL,
  internet_exposed boolean NOT NULL,
  requires_auth    boolean NOT NULL,
  sensitive        boolean NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS answers (
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  control_id     text NOT NULL,
  status         text NOT NULL CHECK (status IN ('implemented','partial','missing','na')),
  note           text NOT NULL DEFAULT '',
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (application_id, control_id)
);

CREATE TABLE IF NOT EXISTS findings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id  uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  source          text NOT NULL CHECK (source IN ('checklist','scan','surface','manual')),
  source_key      text,
  title           text NOT NULL,
  description     text NOT NULL DEFAULT '',
  category        text NOT NULL,
  severity        text NOT NULL CHECK (severity IN ('critical','high','medium','low')),
  recommendation  text NOT NULL,
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','accepted')),
  owasp           text NOT NULL DEFAULT '',
  cwe             text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, source_key)
);

CREATE TABLE IF NOT EXISTS finding_events (
  id          bigserial PRIMARY KEY,
  finding_id  uuid NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
  from_status text,
  to_status   text NOT NULL,
  note        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS score_history (
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  day            date NOT NULL DEFAULT current_date,
  score          int,
  open_findings  int NOT NULL,
  PRIMARY KEY (application_id, day)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         bigserial PRIMARY KEY,
  user_id    uuid,
  event      text NOT NULL,
  ip         text NOT NULL DEFAULT '',
  detail     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scans (
  id             bigserial PRIMARY KEY,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  url            text NOT NULL,
  status_code    int  NOT NULL,
  results        jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
