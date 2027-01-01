CREATE TABLE outbox (
 id uuid PRIMARY KEY, run_id text NOT NULL REFERENCES runs,
 created_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz, traceparent text
);
CREATE INDEX pending_events ON outbox(created_at) WHERE published_at IS NULL;
CREATE TABLE processed_events (
 consumer text NOT NULL, event_id uuid REFERENCES outbox,
 processed_at timestamptz DEFAULT clock_timestamp(),PRIMARY KEY(consumer,event_id)
);
