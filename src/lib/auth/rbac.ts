import { UserRole } from "@prisma/client";
import { authenticator } from "otplib";
import { decryptSensitive } from "../crypto/encryption";

export type AdminPermission =
  | "VIEW_STATS"
  | "MANAGE_GAMES"
  | "MANAGE_ORDERS"
  | "APPROVE_SYRIAN_PAYMENTS"
  | "MANAGE_SUPPLIERS"
  | "MANAGE_CRYPTO_WALLETS"
  | "MANAGE_CUSTOMERS"
  | "VIEW_AUDIT_LOGS";

const ROLE_PERMISSIONS: Record<UserRole, AdminPermission[]> = {
  CUSTOMER: [],
  SUPPORT: ["VIEW_STATS", "MANAGE_ORDERS", "MANAGE_CUSTOMERS"],
  FINANCE: [
    "VIEW_STATS",
    "MANAGE_ORDERS",
    "APPROVE_SYRIAN_PAYMENTS",
    "VIEW_AUDIT_LOGS",
  ],
  ADMIN: [
    "VIEW_STATS",
    "MANAGE_GAMES",
    "MANAGE_ORDERS",
    "APPROVE_SYRIAN_PAYMENTS",
    "MANAGE_SUPPLIERS",
    "MANAGE_CUSTOMERS",
    "VIEW_AUDIT_LOGS",
  ],
  SUPER_ADMIN: [
    "VIEW_STATS",
    "MANAGE_GAMES",
    "MANAGE_ORDERS",
    "APPROVE_SYRIAN_PAYMENTS",
    "MANAGE_SUPPLIERS",
    "MANAGE_CRYPTO_WALLETS",
    "MANAGE_CUSTOMERS",
    "VIEW_AUDIT_LOGS",
  ],
};

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isStaffRole(role: UserRole): boolean {
  return role !== UserRole.CUSTOMER;
}

export function verifyTotpCode(encryptedSecret: string, token: string): boolean {
  try {
    const secret = decryptSensitive(encryptedSecret);
    return authenticator.verify({ token, secret });
  } catch {
    return false;
  }
}

export function generateTotpSetup(email: string) {
  const secret = authenticator.generateSecret();
  const issuer = process.env.ADMIN_2FA_ISSUER || "edlbe-store";
  const otpauthUrl = authenticator.keyuri(email, issuer, secret);
  return { secret, otpauthUrl };
}
