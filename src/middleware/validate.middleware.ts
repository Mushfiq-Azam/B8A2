import type { RequestHandler } from "express";
import { z } from "zod";

import { AppError, type ValidationErrorDetail } from "../utils/AppError.js";

export const formatValidationErrors = (
  error: z.ZodError,
): ValidationErrorDetail[] =>
  error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));

/**
 * Validates and replaces req.body with the parsed Zod output.
 * Unknown keys are stripped by the default Zod object behavior.
 */
export const validateBody = (schema: z.ZodType): RequestHandler => {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(
        new AppError(
          "Validation Error",
          400,
          true,
          formatValidationErrors(result.error),
        ),
      );
      return;
    }

    req.body = result.data;
    next();
  };
};

/**
 * Validates :id as a positive integer and returns a resource-specific
 * validation error when the route parameter is invalid.
 */
export const validateIdParam =
  (resource: string): RequestHandler =>
  (req, _res, next) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      next(new AppError(`Invalid ${resource} ID`, 400));
      return;
    }

    next();
  };
