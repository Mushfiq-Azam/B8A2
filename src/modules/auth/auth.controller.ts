import type { Request, Response } from "express";

import { sendSuccess } from "../../utils/response.js";
import { loginUser, registerUser } from "./auth.service.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";

export const signup = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = await registerUser(req.body as RegisterInput);

  sendSuccess(res, 201, "User registered successfully", user);
};

export const login = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const result = await loginUser(req.body as LoginInput);

  sendSuccess(res, 200, "Login successful", {
    token: result.token,
    user: result.user,
  });
};
