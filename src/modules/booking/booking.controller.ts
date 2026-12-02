import type { Request, Response } from "express";

import { sendSuccess } from "../../utils/response.js";
import {
  cancelBooking as cancelBookingRecord,
  createBooking as createBookingRecord,
  getUserBookings,
} from "./booking.service.js";
import type { CreateBookingInput } from "./booking.validation.js";

const getUserId = (req: Request): number => Number(req.user?.id);

export const createBooking = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const booking = await createBookingRecord(
    getUserId(req),
    req.body as CreateBookingInput,
  );

  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getBookings = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const bookings = await getUserBookings(getUserId(req));

  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const booking = await cancelBookingRecord(
    Number(req.params.id),
    getUserId(req),
  );

  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
