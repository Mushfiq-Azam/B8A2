import assert from "node:assert/strict";
import test, { after } from "node:test";
import type { QueryResultRow } from "pg";

import { closePool, pool } from "../src/config/db.js";

interface TableRow extends QueryResultRow {
  table_name: string;
}

interface ConstraintRow extends QueryResultRow {
  conname: string;
}

interface IndexRow extends QueryResultRow {
  indexname: string;
}

interface TriggerRow extends QueryResultRow {
  trigger_name: string;
}

after(async () => {
  await closePool();
});

test("database schema contains required tables, constraints, indexes, and triggers", async () => {
  const tables = await pool.query<TableRow>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name IN ('users', 'events', 'bookings')
     ORDER BY table_name`,
  );

  assert.deepEqual(
    tables.rows.map((row) => row.table_name),
    ["bookings", "events", "users"],
  );

  const constraints = await pool.query<ConstraintRow>(
    `SELECT conname
     FROM pg_constraint
     WHERE conrelid IN (
       'users'::regclass,
       'events'::regclass,
       'bookings'::regclass
     )`,
  );

  const constraintNames = new Set(
    constraints.rows.map((row) => row.conname),
  );

  for (const requiredConstraint of [
    "users_email_unique",
    "users_role_valid",
    "events_total_seats_positive",
    "events_available_seats_non_negative",
    "events_available_seats_within_total",
    "events_price_non_negative",
    "events_organizer_id_fkey",
    "bookings_tickets_booked_positive",
    "bookings_status_valid",
    "bookings_event_id_fkey",
    "bookings_attendee_id_fkey",
  ]) {
    assert.equal(
      constraintNames.has(requiredConstraint),
      true,
      `Missing database constraint: ${requiredConstraint}`,
    );
  }

  const indexes = await pool.query<IndexRow>(
    `SELECT indexname
     FROM pg_indexes
     WHERE schemaname = 'public'
       AND tablename IN ('users', 'events', 'bookings')`,
  );

  const indexNames = new Set(indexes.rows.map((row) => row.indexname));

  for (const requiredIndex of [
    "idx_events_organizer_id",
    "idx_events_date",
    "idx_bookings_event_id",
    "idx_bookings_attendee_id",
    "idx_bookings_status",
  ]) {
    assert.equal(
      indexNames.has(requiredIndex),
      true,
      `Missing database index: ${requiredIndex}`,
    );
  }

  const triggers = await pool.query<TriggerRow>(
    `SELECT trigger_name
     FROM information_schema.triggers
     WHERE trigger_schema = 'public'
       AND event_object_table IN ('users', 'events', 'bookings')`,
  );

  const triggerNames = new Set(triggers.rows.map((row) => row.trigger_name));

  for (const requiredTrigger of [
    "trg_users_set_updated_at",
    "trg_events_set_updated_at",
    "trg_bookings_set_updated_at",
    "trg_events_prevent_delete_with_confirmed_bookings",
  ]) {
    assert.equal(
      triggerNames.has(requiredTrigger),
      true,
      `Missing database trigger: ${requiredTrigger}`,
    );
  }
});
