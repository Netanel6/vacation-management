import { z } from "zod";

/** The lower bound exists because PostgreSQL has no year 0. */
export const isoDate = z.iso
  .date("Use a real date in the format YYYY-MM-DD")
  .refine((value) => value >= "1900-01-01", "Use a date from 1900 onwards");

/** PostgreSQL text cannot hold the NUL character, so it is refused here instead of failing there. */
export const text = (message?: string) =>
  z.string(message).refine((value) => !value.includes("\u0000"), "Remove unsupported characters");
