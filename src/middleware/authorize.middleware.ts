import type { RequestHandler } from "express";

import type { UserRole } from "../modules/auth/auth.validation.js";
import { AppError } from "../utils/AppError.js";

export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      next(
        new AppError(
          "You do not have permission to perform this action",
          403,
        ),
      );
      return;
    }

    next();
  };
};
