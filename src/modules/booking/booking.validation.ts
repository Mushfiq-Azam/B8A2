import { z } from "zod";

export const createBookingSchema = z.object({
  event_id: z.coerce
    .number()
    .int("Event ID must be an integer")
    .positive("Event ID must be greater than 0"),
  tickets_booked: z.coerce
    .number()
    .int("Tickets booked must be an integer")
    .positive("Tickets booked must be at least 1"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
