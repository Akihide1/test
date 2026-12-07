-- Esquema de Raíz Nutrición. Escrito para SQLite (demo) y fácil de pasar a PostgreSQL.
-- Cada tabla corresponde a algo que hoy vive en el objeto "state" del Store.

CREATE TABLE usuarios (
  id             TEXT PRIMARY KEY,
  rol            TEXT NOT NULL CHECK (rol IN ('paciente','profesional','recepcion')),
  nombre         TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  clave_hash     TEXT NOT NULL,            -- nunca la clave en texto plano
  hc             TEXT UNIQUE,              -- historia clínica, solo pacientes
  dni            TEXT UNIQUE,
  tel            TEXT,
  nacimiento     TEXT,
  obra_social    TEXT,
  nro_afiliado   TEXT,
  prof_asignado  INTEGER,                  -- índice del profesional de cabecera
  prof_index     INTEGER                   -- solo profesionales: su lugar en PROFS
);
CREATE INDEX idx_usuarios_nombre ON usuarios (nombre);
CREATE INDEX idx_usuarios_rol    ON usuarios (rol);

CREATE TABLE turnos (
  id         TEXT PRIMARY KEY,
  uid        TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  prof       INTEGER NOT NULL,
  fecha      TEXT NOT NULL,                -- AAAA-MM-DD
  hora       TEXT NOT NULL,
  modalidad  TEXT NOT NULL CHECK (modalidad IN ('Presencial','Online')),
  cobertura  TEXT,
  bono       TEXT,
  estado     TEXT NOT NULL DEFAULT 'confirmado'
             CHECK (estado IN ('confirmado','en_espera','en_consultorio','atendido','ausente','cancelado')),
  llegada    TEXT
);
-- La base impide dos turnos en el mismo horario con el mismo profesional,
-- aunque dos personas lo pidan en el mismo segundo. Los cancelados no cuentan.
CREATE UNIQUE INDEX uq_turno_horario ON turnos (prof, fecha, hora) WHERE estado <> 'cancelado';
CREATE INDEX idx_turnos_fecha ON turnos (fecha, prof);
CREATE INDEX idx_turnos_uid   ON turnos (uid);

CREATE TABLE bloqueos (
  id      TEXT PRIMARY KEY,
  prof    INTEGER NOT NULL,
  fecha   TEXT NOT NULL,
  hora    TEXT NOT NULL,
  motivo  TEXT
);

CREATE TABLE boletas (
  id              TEXT PRIMARY KEY,
  uid             TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  prof            INTEGER,
  concepto        TEXT NOT NULL,
  monto           INTEGER NOT NULL CHECK (monto > 0),
  fecha           TEXT NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobada','rechazada')),
  motivo_rechazo  TEXT,
  archivo         TEXT,                    -- nombre original
  mime            TEXT,
  adjunto         TEXT                     -- DEMO: la imagen en base64. En producción: ruta a almacenamiento de archivos
);
CREATE INDEX idx_boletas_uid    ON boletas (uid);
CREATE INDEX idx_boletas_estado ON boletas (estado);

CREATE TABLE fichas (
  uid          TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  talla        REAL,
  objetivo     TEXT,
  patologias   TEXT,
  alergias     TEXT,
  medicacion   TEXT,
  indicaciones TEXT
);

CREATE TABLE mediciones (
  id       TEXT PRIMARY KEY,
  uid      TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha    TEXT NOT NULL,
  kg       REAL, cintura REAL, grasa REAL, musculo REAL
);
CREATE INDEX idx_mediciones_uid ON mediciones (uid, fecha);

-- Notas que solo ven los profesionales (el paciente y recepción no las reciben).
CREATE TABLE notas_privadas (
  id          TEXT PRIMARY KEY,
  uid         TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha       TEXT NOT NULL,
  prof_nombre TEXT,
  texto       TEXT NOT NULL
);
CREATE INDEX idx_notas_uid ON notas_privadas (uid);
