import express, { type Application } from "express";

import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";
import { authRouter } from "./modules/auth/auth.route.js";
import { bookingRouter } from "./modules/booking/booking.route.js";
import { eventRouter } from "./modules/event/event.route.js";

const app: Application = express();

app.disable("x-powered-by");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/events", eventRouter);
app.use("/api/v1/bookings", bookingRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
