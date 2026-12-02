import type { QueryResultRow } from "pg";

import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import type { EventRecord } from "../event/event.service.js";
import type { CreateBookingInput } from "./booking.validation.js";

export type BookingStatus = "confirmed" | "cancelled";

export interface BookingRecord extends QueryResultRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

interface BookingWithEventDate extends BookingRecord {
  event_date: Date;
}

interface UserBookingRow extends QueryResultRow {
  id: number;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
}

export interface UserBooking {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
}

const BOOKING_COLUMNS = `
  id, event_id, attendee_id, tickets_booked,
  total_price, status, created_at, updated_at
`;

export const createBooking = async (
  userId: number,
  input: CreateBookingInput,
): Promise<BookingRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<EventRecord>(
      `SELECT
         id, title, description, category, date, location,
         total_seats, available_seats, price, organizer_id,
         created_at, updated_at
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [input.event_id],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (event.organizer_id === userId) {
      throw new AppError(
        "You cannot book tickets for your own event",
        403,
      );
    }

    if (event.date.getTime() <= Date.now()) {
      throw new AppError(
        "Cannot book tickets for an event that has already started",
        400,
      );
    }

    if (event.available_seats < input.tickets_booked) {
      throw new AppError(
        "Insufficient available seats for this event",
        400,
      );
    }

    const seatUpdate = await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1
       WHERE id = $2 AND available_seats >= $1
       RETURNING available_seats`,
      [input.tickets_booked, input.event_id],
    );

    if (seatUpdate.rowCount !== 1) {
      throw new AppError(
        "Insufficient available seats for this event",
        400,
      );
    }

    const totalPrice = (
      Number(event.price) * input.tickets_booked
    ).toFixed(2);

    const result = await client.query<BookingRecord>(
      `INSERT INTO bookings (
         event_id, attendee_id, tickets_booked, total_price, status
       )
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING ${BOOKING_COLUMNS}`,
      [
        input.event_id,
        userId,
        input.tickets_booked,
        totalPrice,
      ],
    );

    const booking = result.rows[0];

    if (!booking) {
      throw new AppError("Unable to create booking", 500);
    }

    await client.query("COMMIT");

    return booking;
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

export const getUserBookings = async (
  userId: number,
): Promise<UserBooking[]> => {
  const result = await pool.query<UserBookingRow>(
    `SELECT
       b.id,
       e.id AS event_id,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

export const cancelBooking = async (
  bookingId: number,
  userId: number,
): Promise<BookingRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<BookingWithEventDate>(
      `SELECT
         b.id, b.event_id, b.attendee_id, b.tickets_booked,
         b.total_price, b.status, b.created_at, b.updated_at,
         e.date AS event_date
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b, e`,
      [bookingId],
    );

    const booking = bookingResult.rows[0];

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    if (booking.attendee_id !== userId) {
      throw new AppError("You can only cancel your own bookings", 403);
    }

    if (booking.status === "cancelled") {
      throw new AppError("Booking is already cancelled", 409);
    }

    if (booking.event_date.getTime() <= Date.now()) {
      throw new AppError(
        "Cannot cancel a booking after the event has started",
        400,
      );
    }

    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id],
    );

    const result = await client.query<BookingRecord>(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [bookingId],
    );

    const cancelledBooking = result.rows[0];

    if (!cancelledBooking) {
      throw new AppError("Unable to cancel booking", 500);
    }

    await client.query("COMMIT");

    return cancelledBooking;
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
