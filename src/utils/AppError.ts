export interface ValidationErrorDetail {
  field: string;
  message: string;
}

/**
 * Represents an expected application error with an HTTP status code.
 * Unexpected errors should be handled separately by the error middleware.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly errors?: ValidationErrorDetail[];

  constructor(
    message: string,
    statusCode: number,
    isOperational: boolean = true,
    errors?: ValidationErrorDetail[],
  ) {
    super(message);

    this.name = "AppError";
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.errors = errors;

    Error.captureStackTrace(this, AppError);
  }
}
