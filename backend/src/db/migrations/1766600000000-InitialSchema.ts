import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1766600000000 implements MigrationInterface {
  name = "InitialSchema1766600000000";

  async up(q: QueryRunner): Promise<void> {
    // btree_gist lets one exclusion constraint combine "same user" with "overlapping dates".
    await q.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    await q.query(`CREATE TYPE user_role AS ENUM ('REQUESTER', 'VALIDATOR')`);
    await q.query(`CREATE TYPE request_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')`);
    await q.query(`CREATE TYPE request_event_type AS ENUM ('SUBMITTED', 'EDITED', 'APPROVED', 'REJECTED', 'CANCELLED')`);
    await q.query(`CREATE TYPE notification_type AS ENUM ('REQUEST_SUBMITTED', 'REQUEST_APPROVED', 'REQUEST_REJECTED')`);

    await q.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE,
        full_name text NOT NULL,
        password_hash text NOT NULL,
        role user_role NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);

    await q.query(`
      CREATE TABLE vacation_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        requester_id uuid NOT NULL REFERENCES users (id),
        start_date date NOT NULL,
        end_date date NOT NULL,
        reason varchar(500),
        status request_status NOT NULL DEFAULT 'PENDING',
        decision_comment varchar(500),
        decided_by uuid REFERENCES users (id),
        decided_at timestamptz,
        version int NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT vacation_dates_ordered CHECK (end_date >= start_date),
        CONSTRAINT vacation_rejection_explained
          CHECK (status <> 'REJECTED' OR btrim(coalesce(decision_comment, '')) <> ''),
        CONSTRAINT vacation_no_overlap EXCLUDE USING gist
          (requester_id WITH =, daterange(start_date, end_date, '[]') WITH &&)
          WHERE (status IN ('PENDING', 'APPROVED'))
      )`);
    await q.query(`CREATE INDEX vacation_requests_requester_idx ON vacation_requests (requester_id, created_at DESC)`);
    await q.query(`CREATE INDEX vacation_requests_status_idx ON vacation_requests (status, created_at DESC)`);
    await q.query(`CREATE INDEX vacation_requests_range_idx ON vacation_requests (start_date, end_date)`);

    await q.query(`
      CREATE TABLE request_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id uuid NOT NULL REFERENCES vacation_requests (id) ON DELETE CASCADE,
        actor_id uuid NOT NULL REFERENCES users (id),
        type request_event_type NOT NULL,
        changes jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX request_events_request_idx ON request_events (request_id, created_at)`);

    await q.query(`
      CREATE TABLE notifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        recipient_id uuid NOT NULL REFERENCES users (id),
        request_id uuid NOT NULL REFERENCES vacation_requests (id) ON DELETE CASCADE,
        type notification_type NOT NULL,
        read_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX notifications_recipient_idx ON notifications (recipient_id, created_at DESC)`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const table of ["notifications", "request_events", "vacation_requests", "users"]) {
      await q.query(`DROP TABLE ${table}`);
    }
    for (const type of ["notification_type", "request_event_type", "request_status", "user_role"]) {
      await q.query(`DROP TYPE ${type}`);
    }
  }
}
