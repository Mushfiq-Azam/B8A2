import type { RequestHandler } from "express";
import { verify } from "jsonwebtoken";

import { env } from "../config/env.js";
import type { UserRole } from "../modules/auth/auth.validation.js";
import { AppError } from "../utils/AppError.js";

const isUserRole = (value: unknown): value is UserRole =>
  value === "attendee" || value === "organizer";

export const authenticate: RequestHandler = (req, _res, next) => {
  const authorization = req.headers.authorization?.trim();

  if (!authorization) {
    next(new AppError("Authentication required", 401));
    return;
  }

  const token = authorization.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    next(new AppError("Authentication required", 401));
    return;
  }

  try {
    const decoded = verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.id !== "number" ||
      !Number.isInteger(decoded.id) ||
      decoded.id <= 0 ||
      !isUserRole(decoded.role)
    ) {
      next(new AppError("Invalid or expired token", 401));
      return;
    }

    req.user = {
      id: String(decoded.id),
      role: decoded.role,
    };

    next();
  } catch {
    next(new AppError("Invalid or expired token", 401));
  }
};
