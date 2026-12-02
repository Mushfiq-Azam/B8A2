import express, { type Application } from "express";

import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";
import { authRouter } from "./modules/auth/auth.route.js";
import { bookingRouter } from "./modules/booking/booking.route.js";
import { eventRouter } from "./modules/event/event.route.js";
import { sendSuccess } from "./utils/response.js";

const app: Application = express();

app.disable("x-powered-by");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/v1", (_req, res) => {
  sendSuccess(res, 200, "Welcome to EventHive API", {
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
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/events", eventRouter);
app.use("/api/v1/bookings", bookingRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
