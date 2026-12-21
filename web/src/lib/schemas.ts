import { z } from "zod";

export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
export const ZIP_PATTERN = /^\d{5}$/;

export const estimateFormSchema = z.object({
  make: z.string().trim().min(1, "Select or enter a make."),
  model: z.string().trim().min(1, "Select or enter a model."),
  year: z.coerce
    .number({ invalid_type_error: "Enter a valid year." })
    .int("Year must be a whole number.")
    .min(1990, "Year must be 1990 or later.")
    .max(2027, "Year cannot be after 2027."),
  mileage_miles: z.coerce
    .number({ invalid_type_error: "Enter mileage in miles." })
    .int("Mileage must be a whole number.")
    .min(1, "Mileage must be greater than 0.")
    .max(400_000, "Mileage cannot exceed 400,000 miles."),
  trim: z.string().trim().max(100).optional().default(""),
  msrp_usd: z
    .union([z.literal(""), z.coerce.number()])
    .optional()
    .refine(
      (val) => val === "" || val === undefined || (val >= 5_000 && val <= 500_000),
      "Original MSRP must be between $5,000 and $500,000."
    ),
  fuel: z.string().trim().optional().default(""),
  transmission: z.string().trim().optional().default(""),
  drivetrain: z.string().trim().optional().default(""),
  body_type: z.string().trim().optional().default(""),
  vin: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => v === "" || VIN_PATTERN.test(v),
      "VIN must be 17 letters/digits (no I, O, or Q)."
    ),
  seller_zip: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (v) => v === "" || ZIP_PATTERN.test(v),
      "ZIP code must be exactly 5 digits."
    ),
});

export type EstimateFormValues = z.input<typeof estimateFormSchema>;
export type EstimateFormParsed = z.output<typeof estimateFormSchema>;
