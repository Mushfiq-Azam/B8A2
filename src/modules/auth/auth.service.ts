import bcrypt from "bcrypt";
import { sign, type SignOptions } from "jsonwebtoken";
import { DatabaseError, type QueryResultRow } from "pg";

import { pool } from "../../config/db.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import type {
  LoginInput,
  RegisterInput,
  UserRole,
} from "./auth.validation.js";

export interface SafeUser extends QueryResultRow {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface RegisteredUser extends SafeUser {
  created_at: Date;
  updated_at: Date;
}

export interface AuthResult {
  user: SafeUser;
  token: string;
}

export interface JwtUserPayload {
  id: number;
  role: UserRole;
}

interface UserWithPassword extends SafeUser {
  password: string;
}

interface UserIdRow extends QueryResultRow {
  id: number;
}

const PASSWORD_HASH_ROUNDS = 10;

const toSafeUser = (user: UserWithPassword): SafeUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
});

const createAccessToken = (user: SafeUser): string => {
  const payload: JwtUserPayload = {
    id: user.id,
    role: user.role,
  };

  return sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
};

export const registerUser = async (
  input: RegisterInput,
): Promise<RegisteredUser> => {
  const existingUser = await pool.query<UserIdRow>(
    "SELECT id FROM users WHERE email = $1 LIMIT 1",
    [input.email],
  );

  if (existingUser.rows.length > 0) {
    throw new AppError("Email is already registered", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);

  try {
    const result = await pool.query<RegisteredUser>(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.name, input.email, passwordHash, input.role],
    );

    const user = result.rows[0];

    if (!user) {
      throw new AppError("Unable to create user", 500);
    }

    return user;
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23505") {
      throw new AppError("Email is already registered", 409);
    }

    throw error;
  }
};

export const loginUser = async (input: LoginInput): Promise<AuthResult> => {
  const result = await pool.query<UserWithPassword>(
    `SELECT id, name, email, password, role
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [input.email],
  );

  const user = result.rows[0];

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password);

  if (!passwordMatches) {
    throw new AppError("Invalid email or password", 401);
  }

  const safeUser = toSafeUser(user);

  return {
    user: safeUser,
    token: createAccessToken(safeUser),
  };
};
