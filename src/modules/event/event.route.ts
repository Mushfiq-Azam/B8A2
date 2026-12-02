import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";
import { authorizeRoles } from "../../middleware/authorize.middleware.js";
import {
  validateBody,
  validateIdParam,
} from "../../middleware/validate.middleware.js";
import {
  createEvent,
  deleteEvent,
  getEvent,
  getEvents,
  updateEvent,
} from "./event.controller.js";
import {
  createEventSchema,
  updateEventSchema,
} from "./event.validation.js";

export const eventRouter = Router();

eventRouter.post(
  "/",
  authenticate,
  authorizeRoles("organizer"),
  validateBody(createEventSchema),
  createEvent,
);

eventRouter.get("/", getEvents);

eventRouter.get("/:id", validateIdParam("event"), getEvent);

eventRouter.patch(
  "/:id",
  authenticate,
  authorizeRoles("organizer"),
  validateIdParam("event"),
  validateBody(updateEventSchema),
  updateEvent,
);

eventRouter.delete(
  "/:id",
  authenticate,
  authorizeRoles("organizer"),
  validateIdParam("event"),
  deleteEvent,
);
