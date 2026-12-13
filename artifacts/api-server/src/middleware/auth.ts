import type { Request, Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { and, eq } from "drizzle-orm";
import jwt from "jsonwebtoken";

const isProduction = process.env.NODE_ENV === "production";
const JWT_SECRET = process.env.JWT_SECRET ?? (
  isProduction ? "" : "quadtours-local-development-secret"
);

if (!JWT_SECRET || (isProduction && JWT_SECRET.length < 32)) {
  throw new Error("JWT_SECRET must be set to at least 32 characters in production.");
}

export interface JwtPayload {
  userId: number;
  companyId: number;
  role: string;
}

// Augment Express Request to carry auth info
declare global {
  namespace Express {
    interface Request {
      auth?: JwtPayload;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.auth = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireGuide(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return res.status(401).json({ error: "Authentication required" });
  return getCurrentRole(req, res, role => {
    if (role === null) return res.status(401).json({ error: "User is inactive or unavailable" });
    if (role !== "guide") return res.status(403).json({ error: "Guide access required" });
    return next();
  });
}

export function restrictGuideAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return res.status(401).json({ error: "Authentication required" });
  return getCurrentRole(req, res, role => {
    if (role === null) return res.status(401).json({ error: "User is inactive or unavailable" });
    if (role === "guide") {
      return res.status(403).json({ error: "Guide accounts are limited to the guide calendar" });
    }
    return next();
  });
}

function getCurrentRole(
  req: Request,
  res: Response,
  continueWithRole: (role: string | null) => void,
) {
  db.select({ role: usersTable.role, active: usersTable.active })
    .from(usersTable)
    .where(and(
      eq(usersTable.id, req.auth!.userId),
      eq(usersTable.companyId, req.auth!.companyId),
    ))
    .then(([user]) => continueWithRole(user?.active ? user.role : null))
    .catch(err => {
      req.log.error(err);
      res.status(500).json({ error: "Internal server error" });
    });
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
}
