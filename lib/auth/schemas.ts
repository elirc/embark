/**
 * Request bodies of the auth and account routes (validated with Zod; SPEC 7 "API"). Password
 * strength is checked separately (`passwordProblem`) so its message lands on the field.
 */
import { z } from "zod";
import { MAX_PASSWORD_LENGTH } from "./password";

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter a valid email address."));

/** Passwords are never trimmed: spaces are characters too. */
const PasswordField = z
  .string({ error: "Enter a password." })
  .min(1, "Enter a password.")
  .max(MAX_PASSWORD_LENGTH, `Use at most ${MAX_PASSWORD_LENGTH} characters.`);

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a display name.")
  .max(60, "Use at most 60 characters.")
  // No control characters (they would end up on certificates).
  .refine((v) => !/[\u0000-\u001f\u007f]/.test(v), "Use letters, numbers and punctuation only.");

export const SignupSchema = z.object({
  email: EmailSchema,
  password: PasswordField,
  displayName: DisplayNameSchema,
});

export const LoginSchema = z.object({ email: EmailSchema, password: PasswordField });

export const ResetRequestSchema = z.object({ email: EmailSchema });

export const ResetConfirmSchema = z.object({
  token: z.string().min(1, "This reset link is incomplete.").max(200),
  password: PasswordField,
});

export const ChangePasswordSchema = z.object({
  currentPassword: PasswordField,
  newPassword: PasswordField,
});

export const DeleteAccountSchema = z.object({ password: PasswordField });

export const ProfileSchema = z.object({ displayName: DisplayNameSchema });
