CREATE TABLE IF NOT EXISTS runs (
 id text PRIMARY KEY, seed int NOT NULL, scenario text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), observed int NOT NULL DEFAULT 0 CHECK(observed BETWEEN 0 AND 10080),
 speed int NOT NULL DEFAULT 0, fault boolean DEFAULT false, loading boolean DEFAULT true,
 duplicates int DEFAULT 0, accepted int DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rooms (
 id text PRIMARY KEY, building text NOT NULL, zone text NOT NULL
);
INSERT INTO rooms SELECT id,'Bloco 1','America/Fortaleza' FROM unnest(ARRAY['A','B','C']) id ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS devices (
 id text PRIMARY KEY, room text UNIQUE NOT NULL REFERENCES rooms, origin text DEFAULT 'simulator',
 measures text[] DEFAULT ARRAY['power','temperature','humidity'], interval_s int DEFAULT 60
);
INSERT INTO devices(id,room) SELECT id,id FROM rooms ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS readings (
 run_id text REFERENCES runs, event_id text NOT NULL, device_id text NOT NULL REFERENCES devices,
 recorded_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 interval_s int NOT NULL CHECK(interval_s=60), power_avg_w numeric CHECK(power_avg_w>=0),
 temperature_c numeric, humidity_pct numeric CHECK(humidity_pct BETWEEN 0 AND 100),
 PRIMARY KEY (run_id,event_id), UNIQUE (run_id,device_id,recorded_at)
);
CREATE TABLE IF NOT EXISTS rejections (
 id bigserial PRIMARY KEY, run_id text, item int, reason text NOT NULL, received_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tariffs (
 run_id text REFERENCES runs, room text REFERENCES rooms, since timestamptz NOT NULL, rate numeric NOT NULL CHECK(rate>=0),
 PRIMARY KEY(run_id,room,since)
);
CREATE TABLE IF NOT EXISTS schedules (
 run_id text REFERENCES runs, room text REFERENCES rooms, since timestamptz NOT NULL,
 config jsonb NOT NULL, PRIMARY KEY(run_id,room,since)
);
CREATE TABLE IF NOT EXISTS alerts (
 id serial PRIMARY KEY,run_id text NOT NULL REFERENCES runs, room text NOT NULL REFERENCES rooms,
 kind text NOT NULL, started timestamptz NOT NULL, evidence jsonb NOT NULL,
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','ack','closed')),
 version int NOT NULL DEFAULT 1, current_record boolean NOT NULL DEFAULT true,
 UNIQUE(run_id,room,kind,started)
);
CREATE TABLE IF NOT EXISTS alert_history (
 id serial PRIMARY KEY, alert_id int NOT NULL REFERENCES alerts, actor text NOT NULL, created_at timestamptz DEFAULT now(),
 state text NOT NULL, reason text NOT NULL, version int NOT NULL, UNIQUE(alert_id,version)
);
