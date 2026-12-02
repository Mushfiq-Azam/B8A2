import type { Request, Response } from "express";

import { sendSuccess } from "../../utils/response.js";
import {
  createEvent as createEventRecord,
  deleteEvent as deleteEventRecord,
  getEventById,
  listEvents,
  updateEvent as updateEventRecord,
} from "./event.service.js";
import type {
  CreateEventInput,
  UpdateEventInput,
} from "./event.validation.js";

const getUserId = (req: Request): number => Number(req.user?.id);

export const createEvent = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const event = await createEventRecord(
    getUserId(req),
    req.body as CreateEventInput,
  );

  sendSuccess(res, 201, "Event created successfully", event);
};

export const getEvents = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const search =
    typeof req.query.search === "string" ? req.query.search : undefined;

  const events = await listEvents(search);

  sendSuccess(res, 200, "Events retrieved successfully", events);
};

export const getEvent = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const event = await getEventById(Number(req.params.id));

  sendSuccess(res, 200, "Event retrieved successfully", event);
};

export const updateEvent = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const event = await updateEventRecord(
    Number(req.params.id),
    getUserId(req),
    req.body as UpdateEventInput,
  );

  sendSuccess(res, 200, "Event updated successfully", event);
};

export const deleteEvent = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await deleteEventRecord(Number(req.params.id), getUserId(req));

  sendSuccess(res, 200, "Event deleted successfully", null);
};
