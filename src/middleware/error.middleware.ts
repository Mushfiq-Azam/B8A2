import type { ErrorRequestHandler, RequestHandler, Response } from "express";

import {
  AppError,
  type ValidationErrorDetail,
} from "../utils/AppError.js";

interface ErrorResponseBody {
  success: false;
  message: string;
  errors?: ValidationErrorDetail[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isMalformedJsonError = (error: unknown): boolean =>
  error instanceof SyntaxError &&
  isRecord(error) &&
  error.status === 400 &&
  error.type === "entity.parse.failed";

const sendErrorResponse = (
  res: Response,
  statusCode: number,
  message: string,
  errors?: ValidationErrorDetail[],
): void => {
  const responseBody: ErrorResponseBody = errors
    ? { success: false, message, errors }
    : { success: false, message };

  res.status(statusCode).json(responseBody);
};

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendErrorResponse(res, 404, "Route not found");
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    if (!error.isOperational || error.statusCode >= 500) {
      console.error("Application server error:", error);
      sendErrorResponse(res, 500, "Internal server error");
      return;
    }

    sendErrorResponse(res, error.statusCode, error.message, error.errors);
    return;
  }

  if (isMalformedJsonError(error)) {
    sendErrorResponse(res, 400, "Invalid JSON payload");
    return;
  }

  console.error("Unexpected error:", error);
  sendErrorResponse(res, 500, "Internal server error");
};
