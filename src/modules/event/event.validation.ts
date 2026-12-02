import { z } from "zod";

const dateSchema = z
  .union([
    z.string().trim().min(1, "Event date is required"),
    z.date(),
  ])
  .transform((value) => new Date(value))
  .refine(
    (value) => !Number.isNaN(value.getTime()),
    "Event date must be a valid date",
  );

const eventFields = {
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(255, "Title must be at most 255 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required"),
  category: z
    .string()
    .trim()
    .min(1, "Category is required")
    .max(100, "Category must be at most 100 characters"),
  date: dateSchema,
  location: z
    .string()
    .trim()
    .min(1, "Location is required")
    .max(255, "Location must be at most 255 characters"),
  total_seats: z.coerce
    .number()
    .int("Total seats must be an integer")
    .positive("Total seats must be greater than 0"),
  price: z.coerce
    .number()
    .nonnegative("Price cannot be negative")
    .max(99999999.99, "Price is too large"),
};

export const createEventSchema = z.object(eventFields);

export const updateEventSchema = z
  .object(eventFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
