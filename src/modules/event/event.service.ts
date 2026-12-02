import { DatabaseError, type QueryResultRow } from "pg";

import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import type {
  CreateEventInput,
  UpdateEventInput,
} from "./event.validation.js";

export interface EventRecord extends QueryResultRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizer extends EventRecord {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

interface ConfirmedTicketsRow extends QueryResultRow {
  sold: number;
}

const EVENT_COLUMNS = `
  id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id,
  created_at, updated_at
`;

export const createEvent = async (
  organizerId: number,
  input: CreateEventInput,
): Promise<EventRecord> => {
  const result = await pool.query<EventRecord>(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      organizerId,
    ],
  );

  const event = result.rows[0];

  if (!event) {
    throw new AppError("Unable to create event", 500);
  }

  return event;
};

export const listEvents = async (search?: string): Promise<EventRecord[]> => {
  const trimmedSearch = search?.trim();

  if (trimmedSearch) {
    const result = await pool.query<EventRecord>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${trimmedSearch}%`],
    );

    return result.rows;
  }

  const result = await pool.query<EventRecord>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     ORDER BY created_at DESC`,
  );

  return result.rows;
};

export const getEventById = async (
  eventId: number,
): Promise<EventWithOrganizer> => {
  const result = await pool.query<EventWithOrganizer>(
    `SELECT
       e.id, e.title, e.description, e.category, e.date, e.location,
       e.total_seats, e.available_seats, e.price, e.organizer_id,
       e.created_at, e.updated_at,
       json_build_object(
         'id', u.id,
         'name', u.name,
         'email', u.email
       ) AS organizer
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1
     LIMIT 1`,
    [eventId],
  );

  const event = result.rows[0];

  if (!event) {
    throw new AppError("Event not found", 404);
  }

  return event;
};

export const updateEvent = async (
  eventId: number,
  organizerId: number,
  input: UpdateEventInput,
): Promise<EventRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<EventRecord>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (event.organizer_id !== organizerId) {
      throw new AppError("You can only update your own events", 403);
    }

    const updates: string[] = [];
    const values: unknown[] = [];

    const addUpdate = (column: string, value: unknown): void => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (input.title !== undefined) addUpdate("title", input.title);
    if (input.description !== undefined) {
      addUpdate("description", input.description);
    }
    if (input.category !== undefined) addUpdate("category", input.category);
    if (input.date !== undefined) addUpdate("date", input.date);
    if (input.location !== undefined) addUpdate("location", input.location);
    if (input.price !== undefined) addUpdate("price", input.price);

    if (input.total_seats !== undefined) {
      const soldResult = await client.query<ConfirmedTicketsRow>(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings
         WHERE event_id = $1 AND status = 'confirmed'`,
        [eventId],
      );

      const soldTickets = soldResult.rows[0]?.sold ?? 0;

      if (input.total_seats < soldTickets) {
        throw new AppError(
          "Total seats cannot be less than the number of confirmed tickets",
          400,
        );
      }

      addUpdate("total_seats", input.total_seats);
      addUpdate("available_seats", input.total_seats - soldTickets);
    }

    if (updates.length === 0) {
      throw new AppError("At least one field must be provided", 400);
    }

    values.push(eventId);
    const eventIdPlaceholder = `$${values.length}`;

    values.push(organizerId);
    const organizerPlaceholder = `$${values.length}`;

    const result = await client.query<EventRecord>(
      `UPDATE events
       SET ${updates.join(", ")}
       WHERE id = ${eventIdPlaceholder}
         AND organizer_id = ${organizerPlaceholder}
       RETURNING ${EVENT_COLUMNS}`,
      values,
    );

    const updatedEvent = result.rows[0];

    if (!updatedEvent) {
      throw new AppError("Event not found", 404);
    }

    await client.query("COMMIT");

    return updatedEvent;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error if the rollback itself fails.
    }

    throw error;
  } finally {
    client.release();
  }
};

export const deleteEvent = async (
  eventId: number,
  organizerId: number,
): Promise<null> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<EventRecord>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (event.organizer_id !== organizerId) {
      throw new AppError("You can only delete your own events", 403);
    }

    const confirmedResult = await client.query<ConfirmedTicketsRow>(
      `SELECT COUNT(*)::int AS sold
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );

    if ((confirmedResult.rows[0]?.sold ?? 0) > 0) {
      throw new AppError(
        "Cannot delete an event with confirmed bookings",
        400,
      );
    }

    await client.query("DELETE FROM events WHERE id = $1", [eventId]);
    await client.query("COMMIT");

    return null;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error if the rollback itself fails.
    }

    if (
      error instanceof DatabaseError &&
      (error.code === "P0001" || error.code === "23503")
    ) {
      throw new AppError(
        "Cannot delete an event with confirmed bookings",
        400,
      );
    }

    throw error;
  } finally {
    client.release();
  }
};
