import express, { type Application } from "express";

import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";

export const createApp = (): Application => {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
