-- ============================================================================
-- EventHive Database Schema
-- PostgreSQL schema for the Event & Ticket Booking Platform.
--
-- This file creates:
--   1. users, events, and bookings tables
--   2. Required primary keys, foreign keys, unique, check, and not-null rules
--   3. Indexes for common relational lookups
--   4. A reusable updated_at timestamp trigger function
--   5. updated_at triggers for all three tables
--   6. A BEFORE DELETE trigger that protects events with confirmed bookings
--
-- Run this file against an empty EventHive database. The IF NOT EXISTS clauses
-- make the table/index creation safe to repeat, while trigger definitions are
-- replaced safely by the DROP TRIGGER IF EXISTS statements below.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. USERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'attendee',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_email_unique UNIQUE (email),
    CONSTRAINT users_role_valid CHECK (role IN ('attendee', 'organizer'))
);

-- ============================================================================
-- 2. EVENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    date TIMESTAMPTZ NOT NULL,
    location VARCHAR(255) NOT NULL,
    total_seats INTEGER NOT NULL,
    available_seats INTEGER NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    organizer_id INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT events_total_seats_positive CHECK (total_seats > 0),
    CONSTRAINT events_available_seats_non_negative CHECK (available_seats >= 0),
    CONSTRAINT events_available_seats_within_total CHECK (
        available_seats <= total_seats
    ),
    CONSTRAINT events_price_non_negative CHECK (price >= 0),
    CONSTRAINT events_organizer_id_fkey FOREIGN KEY (organizer_id)
        REFERENCES users (id) ON DELETE RESTRICT
);

-- ============================================================================
-- 3. BOOKINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL,
    attendee_id INTEGER NOT NULL,
    tickets_booked INTEGER NOT NULL,
    total_price NUMERIC(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT bookings_tickets_booked_positive CHECK (tickets_booked > 0),
    CONSTRAINT bookings_status_valid CHECK (status IN ('confirmed', 'cancelled')),
    CONSTRAINT bookings_event_id_fkey FOREIGN KEY (event_id)
        REFERENCES events (id) ON DELETE CASCADE,
    CONSTRAINT bookings_attendee_id_fkey FOREIGN KEY (attendee_id)
        REFERENCES users (id) ON DELETE RESTRICT
);

-- ============================================================================
-- 4. INDEXES
-- ============================================================================
-- Primary keys and the users.email UNIQUE constraint already create indexes.
-- These indexes support the foreign-key lookups and common event queries.

CREATE INDEX IF NOT EXISTS idx_events_organizer_id
    ON events (organizer_id);

CREATE INDEX IF NOT EXISTS idx_events_date
    ON events (date);

CREATE INDEX IF NOT EXISTS idx_bookings_event_id
    ON bookings (event_id);

CREATE INDEX IF NOT EXISTS idx_bookings_attendee_id
    ON bookings (attendee_id);

CREATE INDEX IF NOT EXISTS idx_bookings_status
    ON bookings (status);

-- ============================================================================
-- 5. REUSABLE updated_at TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_set_updated_at ON users;
CREATE TRIGGER trg_users_set_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_set_updated_at ON events;
CREATE TRIGGER trg_events_set_updated_at
BEFORE UPDATE ON events
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_set_updated_at ON bookings;
CREATE TRIGGER trg_bookings_set_updated_at
BEFORE UPDATE ON bookings
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 6. EVENT DELETION PROTECTION
-- ============================================================================
-- An event with at least one confirmed booking cannot be deleted. If an event
-- has only cancelled bookings, this trigger allows the delete and the
-- bookings.event_id ON DELETE CASCADE rule removes those cancelled bookings.

CREATE OR REPLACE FUNCTION prevent_event_delete_with_confirmed_bookings()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM bookings
        WHERE event_id = OLD.id
          AND status = 'confirmed'
    ) THEN
        RAISE EXCEPTION
            'Cannot delete event % because it has confirmed bookings',
            OLD.id
            USING ERRCODE = 'P0001';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_prevent_delete_with_confirmed_bookings
    ON events;
CREATE TRIGGER trg_events_prevent_delete_with_confirmed_bookings
BEFORE DELETE ON events
FOR EACH ROW
EXECUTE FUNCTION prevent_event_delete_with_confirmed_bookings();

-- ============================================================================
-- 7. APPLICATION-LEVEL BUSINESS RULES
-- ============================================================================
-- These rules are intentionally enforced by the future application layer,
-- not by hidden database side effects:
--   - An event is inserted with available_seats equal to total_seats.
--   - When total_seats changes, the application recalculates available_seats
--     as new_total_seats minus the number of confirmed tickets sold.
--   - A booking's total_price is calculated from its tickets_booked value and
--     the event price at the time the booking is created.
--   - Booking cancellation updates status to 'cancelled'.
--
-- The database still enforces the safety rules that must never be bypassed:
-- non-negative seats, available_seats <= total_seats, valid roles/statuses,
-- valid foreign keys, and protection against deleting events with confirmed
-- bookings.

COMMIT;
