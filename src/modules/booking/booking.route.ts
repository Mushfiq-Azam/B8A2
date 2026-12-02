import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";
import {
  validateBody,
  validateIdParam,
} from "../../middleware/validate.middleware.js";
import {
  cancelBooking,
  createBooking,
  getBookings,
} from "./booking.controller.js";
import { createBookingSchema } from "./booking.validation.js";

export const bookingRouter = Router();

bookingRouter.post(
  "/",
  authenticate,
  validateBody(createBookingSchema),
  createBooking,
);

bookingRouter.get("/", authenticate, getBookings);

bookingRouter.patch(
  "/:id/cancel",
  authenticate,
  validateIdParam("booking"),
  cancelBooking,
);
