import { z } from "zod";
import {
  BUDGETS,
  CREDIT_BANDS,
  EMPLOYMENTS,
  TRADE_INS,
  VEHICLES,
} from "./constants";

const values = <T extends readonly { value: string }[]>(list: T) =>
  list.map((i) => i.value) as [T[number]["value"], ...T[number]["value"][]];

export const applicationSchema = z.object({
  vehicle: z.enum(values(VEHICLES)),
  budget: z.enum(values(BUDGETS)),
  tradeIn: z.enum(values(TRADE_INS)),
  credit: z.enum(values(CREDIT_BANDS)),
  employment: z.enum(values(EMPLOYMENTS)),
});

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(25)
    .regex(/^[0-9+()\-.\s]+$/, "Enter a valid phone number"),
});

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use at most 128 characters");

export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
