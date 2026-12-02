import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import test, { after, before } from "node:test";

import app from "../src/app.js";
import { closePool, pool } from "../src/config/db.js";

interface ApiResponse {
  status: number;
  body: any;
}

interface RequestOptions {
  token?: string;
  rawToken?: boolean;
  body?: unknown;
}

let server: Server;
let baseUrl = "";

const createdUserIds: number[] = [];
const createdEventIds: number[] = [];

const request = async (
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse> => {
  const headers: Record<string, string> = {};

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.token) {
    headers.Authorization = options.rawToken
      ? options.token
      : `Bearer ${options.token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body:
      options.body === undefined
        ? undefined
        : JSON.stringify(options.body),
  });

  const text = await response.text();

  return {
    status: response.status,
    body: text.length > 0 ? JSON.parse(text) : null,
  };
};

const cleanup = async (): Promise<void> => {
  if (createdUserIds.length === 0 && createdEventIds.length === 0) {
    return;
  }

  await pool.query(
    `DELETE FROM bookings
     WHERE attendee_id = ANY($1::int[])
        OR event_id = ANY($2::int[])`,
    [createdUserIds, createdEventIds],
  );

  await pool.query(
    `DELETE FROM events
     WHERE organizer_id = ANY($1::int[])
        OR id = ANY($2::int[])`,
    [createdUserIds, createdEventIds],
  );

  if (createdUserIds.length > 0) {
    await pool.query(
      "DELETE FROM users WHERE id = ANY($1::int[])",
      [createdUserIds],
    );
  }
};

before(async () => {
  server = app.listen(0);
  await once(server, "listening");

  const address = server.address();

  if (!address || typeof address === "string") {
    throw new Error("Could not determine test server port");
  }

  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  try {
    await cleanup();
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await closePool();
  }
});

test("GET /api/v1 returns the welcome response", async () => {
  const response = await request("GET", "/api/v1");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    message: "Welcome to EventHive API",
    data: {
      name: "EventHive API",
      version: "1.0.0",
      status: "running",
      endpoints: {
        signup: "POST /api/v1/auth/signup",
        login: "POST /api/v1/auth/login",
        create_event: "POST /api/v1/events",
        list_events: "GET /api/v1/events",
        get_event: "GET /api/v1/events/:id",
        update_event: "PATCH /api/v1/events/:id",
        delete_event: "DELETE /api/v1/events/:id",
        create_booking: "POST /api/v1/bookings",
        list_bookings: "GET /api/v1/bookings",
        cancel_booking: "PATCH /api/v1/bookings/:id/cancel",
      },
    },
  });
});

test("EventHive API end-to-end", async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const organizerEmail = `organizer-${suffix}@eventhive.test`;
  const attendeeEmail = `attendee-${suffix}@eventhive.test`;
  const otherOrganizerEmail = `other-organizer-${suffix}@eventhive.test`;
  const password = "Password123";

  let organizerId = 0;
  let attendeeId = 0;
  let otherOrganizerId = 0;
  let organizerToken = "";
  let attendeeToken = "";
  let otherOrganizerToken = "";
  let eventId = 0;
  let secondEventId = 0;
  let pastEventId = 0;
  let bookingId = 0;
  let confirmedBookingId = 0;

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // 1-2. Signup and login
  const organizerSignup = await request(
    "POST",
    "/api/v1/auth/signup",
    {
      body: {
        name: "Test Organizer",
        email: organizerEmail,
        password,
        role: "organizer",
      },
    },
  );

  assert.equal(organizerSignup.status, 201);
  assert.equal(organizerSignup.body.success, true);
  assert.equal(organizerSignup.body.message, "User registered successfully");
  assert.equal(organizerSignup.body.data.role, "organizer");
  assert.equal(organizerSignup.body.data.email, organizerEmail);
  assert.equal("token" in organizerSignup.body.data, false);
  assert.equal("password" in organizerSignup.body.data, false);
  organizerId = organizerSignup.body.data.id;
  createdUserIds.push(organizerId);

  const attendeeSignup = await request("POST", "/api/v1/auth/signup", {
    body: {
      name: "Test Attendee",
      email: attendeeEmail,
      password,
      role: "attendee",
    },
  });

  assert.equal(attendeeSignup.status, 201);
  assert.equal(attendeeSignup.body.data.role, "attendee");
  attendeeId = attendeeSignup.body.data.id;
  createdUserIds.push(attendeeId);

  const otherOrganizerSignup = await request(
    "POST",
    "/api/v1/auth/signup",
    {
      body: {
        name: "Other Organizer",
        email: otherOrganizerEmail,
        password,
        role: "organizer",
      },
    },
  );

  assert.equal(otherOrganizerSignup.status, 201);
  otherOrganizerId = otherOrganizerSignup.body.data.id;
  createdUserIds.push(otherOrganizerId);

  const duplicateSignup = await request(
    "POST",
    "/api/v1/auth/signup",
    {
      body: {
        name: "Duplicate",
        email: attendeeEmail,
        password,
      },
    },
  );

  assert.equal(duplicateSignup.status, 409);
  assert.deepEqual(duplicateSignup.body, {
    success: false,
    message: "Email is already registered",
  });

  const organizerLogin = await request("POST", "/api/v1/auth/login", {
    body: { email: organizerEmail, password },
  });

  assert.equal(organizerLogin.status, 200);
  assert.equal(organizerLogin.body.data.user.id, organizerId);
  assert.equal(typeof organizerLogin.body.data.token, "string");
  organizerToken = organizerLogin.body.data.token;

  const attendeeLogin = await request("POST", "/api/v1/auth/login", {
    body: { email: attendeeEmail, password },
  });

  assert.equal(attendeeLogin.status, 200);
  attendeeToken = attendeeLogin.body.data.token;

  const otherOrganizerLogin = await request(
    "POST",
    "/api/v1/auth/login",
    {
      body: { email: otherOrganizerEmail, password },
    },
  );

  assert.equal(otherOrganizerLogin.status, 200);
  otherOrganizerToken = otherOrganizerLogin.body.data.token;

  const wrongLogin = await request("POST", "/api/v1/auth/login", {
    body: { email: attendeeEmail, password: "wrong-password" },
  });

  assert.equal(wrongLogin.status, 401);
  assert.deepEqual(wrongLogin.body, {
    success: false,
    message: "Invalid email or password",
  });

  // 3-7. Event operations
  const unauthCreate = await request("POST", "/api/v1/events", {
    body: {
      title: "Unauthorized",
      description: "Should fail",
      category: "tech",
      date: futureDate.toISOString(),
      location: "Dhaka",
      total_seats: 10,
      price: 100,
    },
  });

  assert.equal(unauthCreate.status, 401);

  const attendeeCreate = await request("POST", "/api/v1/events", {
    token: attendeeToken,
    body: {
      title: "Attendee Event",
      description: "Should fail",
      category: "tech",
      date: futureDate.toISOString(),
      location: "Dhaka",
      total_seats: 10,
      price: 100,
    },
  });

  assert.equal(attendeeCreate.status, 403);

  const invalidEvent = await request("POST", "/api/v1/events", {
    token: organizerToken,
    body: {
      title: "",
      description: "Invalid event",
      category: "tech",
      date: "not-a-date",
      location: "Dhaka",
      total_seats: 0,
      price: -1,
    },
  });

  assert.equal(invalidEvent.status, 400);
  assert.equal(invalidEvent.body.success, false);
  assert.equal(invalidEvent.body.message, "Validation Error");
  assert.equal(Array.isArray(invalidEvent.body.errors), true);

  const createResponse = await request("POST", "/api/v1/events", {
    token: organizerToken,
    body: {
      title: "TypeScript Advanced Architecture",
      description:
        "Deep dive into enterprise TypeScript patterns and modular design.",
      category: "tech",
      date: futureDate.toISOString(),
      location: "Dhaka Tech Hub",
      total_seats: 50,
      price: 1500,
      organizer_id: attendeeId,
    },
  });

  assert.equal(createResponse.status, 201);
  assert.equal(createResponse.body.message, "Event created successfully");
  assert.equal(createResponse.body.data.organizer_id, organizerId);
  assert.equal(createResponse.body.data.total_seats, 50);
  assert.equal(createResponse.body.data.available_seats, 50);
  assert.equal(createResponse.body.data.price, "1500.00");
  eventId = createResponse.body.data.id;
  createdEventIds.push(eventId);

  const secondEventResponse = await request(
    "POST",
    "/api/v1/events",
    {
      token: organizerToken,
      body: {
        title: "Deletable Event",
        description: "No bookings will be made for this event.",
        category: "workshop",
        date: futureDate.toISOString(),
        location: "Online",
        total_seats: 5,
        price: 50,
      },
    },
  );

  assert.equal(secondEventResponse.status, 201);
  secondEventId = secondEventResponse.body.data.id;
  createdEventIds.push(secondEventId);

  const pastEventResponse = await request(
    "POST",
    "/api/v1/events",
    {
      token: organizerToken,
      body: {
        title: "Past Event",
        description: "This event has already started.",
        category: "tech",
        date: pastDate.toISOString(),
        location: "Dhaka",
        total_seats: 10,
        price: 100,
      },
    },
  );

  assert.equal(pastEventResponse.status, 201);
  pastEventId = pastEventResponse.body.data.id;
  createdEventIds.push(pastEventId);

  const listResponse = await request("GET", "/api/v1/events");

  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.body.message, "Events retrieved successfully");
  assert.equal(Array.isArray(listResponse.body.data), true);
  assert.equal(
    listResponse.body.data.some((event: any) => event.id === eventId),
    true,
  );

  const searchResponse = await request(
    "GET",
    "/api/v1/events?search=TypeScript",
  );

  assert.equal(searchResponse.status, 200);
  assert.equal(
    searchResponse.body.data.some((event: any) => event.id === eventId),
    true,
  );

  const emptySearchResponse = await request(
    "GET",
    "/api/v1/events?search=does-not-exist-eventhive",
  );

  assert.equal(emptySearchResponse.status, 200);
  assert.deepEqual(emptySearchResponse.body.data, []);

  const detailResponse = await request(
    "GET",
    `/api/v1/events/${eventId}`,
  );

  assert.equal(detailResponse.status, 200);
  assert.equal(detailResponse.body.message, "Event retrieved successfully");
  assert.equal(detailResponse.body.data.organizer.id, organizerId);
  assert.equal(
    detailResponse.body.data.organizer.email,
    organizerEmail,
  );

  const invalidIdResponse = await request(
    "GET",
    "/api/v1/events/not-a-number",
  );

  assert.equal(invalidIdResponse.status, 400);
  assert.deepEqual(invalidIdResponse.body, {
    success: false,
    message: "Invalid event ID",
  });

  const missingEventResponse = await request(
    "GET",
    "/api/v1/events/999999999",
  );

  assert.equal(missingEventResponse.status, 404);
  assert.deepEqual(missingEventResponse.body, {
    success: false,
    message: "Event not found",
  });

  const emptyUpdate = await request(
    "PATCH",
    `/api/v1/events/${eventId}`,
    {
      token: organizerToken,
      body: {},
    },
  );

  assert.equal(emptyUpdate.status, 400);
  assert.equal(emptyUpdate.body.message, "Validation Error");

  const nonOwnerUpdate = await request(
    "PATCH",
    `/api/v1/events/${eventId}`,
    {
      token: otherOrganizerToken,
      body: { title: "Hijacked" },
    },
  );

  assert.equal(nonOwnerUpdate.status, 403);

  const attendeeUpdate = await request(
    "PATCH",
    `/api/v1/events/${eventId}`,
    {
      token: attendeeToken,
      body: { title: "Attendee Update" },
    },
  );

  assert.equal(attendeeUpdate.status, 403);

  // 8-10. Booking operations
  const unauthBooking = await request("POST", "/api/v1/bookings", {
    body: { event_id: eventId, tickets_booked: 1 },
  });

  assert.equal(unauthBooking.status, 401);

  const zeroTicketBooking = await request(
    "POST",
    "/api/v1/bookings",
    {
      token: attendeeToken,
      body: { event_id: eventId, tickets_booked: 0 },
    },
  );

  assert.equal(zeroTicketBooking.status, 400);
  assert.equal(zeroTicketBooking.body.message, "Validation Error");

  const ownEventBooking = await request("POST", "/api/v1/bookings", {
    token: organizerToken,
    body: { event_id: eventId, tickets_booked: 1 },
  });

  assert.equal(ownEventBooking.status, 403);

  const overbooking = await request("POST", "/api/v1/bookings", {
    token: attendeeToken,
    body: { event_id: eventId, tickets_booked: 51 },
  });

  assert.equal(overbooking.status, 400);
  assert.deepEqual(overbooking.body, {
    success: false,
    message: "Insufficient available seats for this event",
  });

  const pastBooking = await request("POST", "/api/v1/bookings", {
    token: attendeeToken,
    body: { event_id: pastEventId, tickets_booked: 1 },
  });

  assert.equal(pastBooking.status, 400);
  assert.equal(
    pastBooking.body.message,
    "Cannot book tickets for an event that has already started",
  );

  const bookingResponse = await request(
    "POST",
    "/api/v1/bookings",
    {
      token: attendeeToken,
      body: { event_id: eventId, tickets_booked: 2 },
    },
  );

  assert.equal(bookingResponse.status, 201);
  assert.equal(bookingResponse.body.message, "Tickets booked successfully");
  assert.equal(bookingResponse.body.data.event_id, eventId);
  assert.equal(bookingResponse.body.data.attendee_id, attendeeId);
  assert.equal(bookingResponse.body.data.tickets_booked, 2);
  assert.equal(bookingResponse.body.data.total_price, "3000.00");
  assert.equal(bookingResponse.body.data.status, "confirmed");
  bookingId = bookingResponse.body.data.id;

  const eventAfterBooking = await request(
    "GET",
    `/api/v1/events/${eventId}`,
  );

  assert.equal(eventAfterBooking.body.data.available_seats, 48);

  const attendeeBookings = await request(
    "GET",
    "/api/v1/bookings",
    { token: attendeeToken },
  );

  assert.equal(attendeeBookings.status, 200);
  assert.equal(attendeeBookings.body.message, "Bookings retrieved successfully");
  assert.equal(attendeeBookings.body.data.length, 1);
  assert.equal(attendeeBookings.body.data[0].id, bookingId);
  assert.equal(attendeeBookings.body.data[0].event.id, eventId);
  assert.equal(
    attendeeBookings.body.data[0].event.title,
    "TypeScript Advanced Architecture",
  );

  const organizerBookings = await request("GET", "/api/v1/bookings", {
    token: organizerToken,
    rawToken: true,
  });

  assert.equal(organizerBookings.status, 200);
  assert.deepEqual(organizerBookings.body.data, []);

  const growSeats = await request(
    "PATCH",
    `/api/v1/events/${eventId}`,
    {
      token: organizerToken,
      body: { total_seats: 60, price: 2000 },
    },
  );

  assert.equal(growSeats.status, 200);
  assert.equal(growSeats.body.data.total_seats, 60);
  assert.equal(growSeats.body.data.available_seats, 58);
  assert.equal(growSeats.body.data.price, "2000.00");

  const tooFewSeats = await request(
    "PATCH",
    `/api/v1/events/${eventId}`,
    {
      token: organizerToken,
      body: { total_seats: 1 },
    },
  );

  assert.equal(tooFewSeats.status, 400);

  const bookingAfterPriceChange = await request(
    "GET",
    "/api/v1/bookings",
    { token: attendeeToken },
  );

  assert.equal(
    bookingAfterPriceChange.body.data[0].total_price,
    "3000.00",
  );

  const otherUserCancel = await request(
    "PATCH",
    `/api/v1/bookings/${bookingId}/cancel`,
    { token: organizerToken },
  );

  assert.equal(otherUserCancel.status, 403);

  const cancelResponse = await request(
    "PATCH",
    `/api/v1/bookings/${bookingId}/cancel`,
    { token: attendeeToken },
  );

  assert.equal(cancelResponse.status, 200);
  assert.equal(cancelResponse.body.message, "Booking cancelled successfully");
  assert.equal(cancelResponse.body.data.status, "cancelled");

  const eventAfterCancel = await request(
    "GET",
    `/api/v1/events/${eventId}`,
  );

  assert.equal(eventAfterCancel.body.data.available_seats, 60);

  const secondCancel = await request(
    "PATCH",
    `/api/v1/bookings/${bookingId}/cancel`,
    { token: attendeeToken },
  );

  assert.equal(secondCancel.status, 409);
  assert.deepEqual(secondCancel.body, {
    success: false,
    message: "Booking is already cancelled",
  });

  const invalidBookingId = await request(
    "PATCH",
    "/api/v1/bookings/not-a-number/cancel",
    { token: attendeeToken },
  );

  assert.equal(invalidBookingId.status, 400);
  assert.deepEqual(invalidBookingId.body, {
    success: false,
    message: "Invalid booking ID",
  });

  const missingBooking = await request(
    "PATCH",
    "/api/v1/bookings/999999999/cancel",
    { token: attendeeToken },
  );

  assert.equal(missingBooking.status, 404);
  assert.deepEqual(missingBooking.body, {
    success: false,
    message: "Booking not found",
  });

  // 5-7. Ownership, confirmed-booking protection, and delete
  const nonOwnerDelete = await request(
    "DELETE",
    `/api/v1/events/${eventId}`,
    { token: otherOrganizerToken },
  );

  assert.equal(nonOwnerDelete.status, 403);

  const attendeeDelete = await request(
    "DELETE",
    `/api/v1/events/${eventId}`,
    { token: attendeeToken },
  );

  assert.equal(attendeeDelete.status, 403);

  const confirmedBooking = await request(
    "POST",
    "/api/v1/bookings",
    {
      token: attendeeToken,
      body: { event_id: eventId, tickets_booked: 1 },
    },
  );

  assert.equal(confirmedBooking.status, 201);
  confirmedBookingId = confirmedBooking.body.data.id;

  const deleteWithConfirmed = await request(
    "DELETE",
    `/api/v1/events/${eventId}`,
    { token: organizerToken },
  );

  assert.equal(deleteWithConfirmed.status, 400);
  assert.deepEqual(deleteWithConfirmed.body, {
    success: false,
    message: "Cannot delete an event with confirmed bookings",
  });

  const cancelConfirmed = await request(
    "PATCH",
    `/api/v1/bookings/${confirmedBookingId}/cancel`,
    { token: attendeeToken },
  );

  assert.equal(cancelConfirmed.status, 200);

  const deleteEventResponse = await request(
    "DELETE",
    `/api/v1/events/${eventId}`,
    { token: organizerToken },
  );

  assert.equal(deleteEventResponse.status, 200);
  assert.deepEqual(deleteEventResponse.body, {
    success: true,
    message: "Event deleted successfully",
    data: null,
  });

  const deleteSecondEvent = await request(
    "DELETE",
    `/api/v1/events/${secondEventId}`,
    { token: organizerToken },
  );

  assert.equal(deleteSecondEvent.status, 200);

  const deletePastEvent = await request(
    "DELETE",
    `/api/v1/events/${pastEventId}`,
    { token: organizerToken },
  );

  assert.equal(deletePastEvent.status, 200);

  console.log("All EventHive end-to-end API checks passed.");
});
