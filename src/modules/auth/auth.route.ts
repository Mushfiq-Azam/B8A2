import { Router } from "express";

import { validateBody } from "../../middleware/validate.middleware.js";
import { login, signup } from "./auth.controller.js";
import { loginSchema, registerSchema } from "./auth.validation.js";

export const authRouter = Router();

authRouter.post("/signup", validateBody(registerSchema), signup);
authRouter.post("/login", validateBody(loginSchema), login);
