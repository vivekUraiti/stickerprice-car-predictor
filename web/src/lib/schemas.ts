import { z } from "zod";

export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
export const ZIP_PATTERN = /^\d{5}$/;

export const US_MIN_YEAR = 2000;
export const US_MAX_YEAR = 2025;
export const US_MODEL_YEARS = Array.from(
  { length: US_MAX_YEAR - US_MIN_YEAR + 1 },
  (_, i) => String(US_MAX_YEAR - i)
);

export const estimateFormSchema = z.object({
  make: z.string().trim().min(1, "Select or enter a make."),
  model: z.string().trim().min(1, "Select or enter a model."),
  year: z.coerce
    .number({ invalid_type_error: "Enter a valid year." })
    .int("Year must be a whole number.")
    .min(US_MIN_YEAR, "Model year must be between 2000 and 2025.")
    .max(US_MAX_YEAR, "Model year must be between 2000 and 2025."),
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

export const ruEstimateFormSchema = z.object({
  brand: z.string().trim().min(1, "Select a brand."),
  name: z.string().trim().min(1, "Select a model."),
  year: z.coerce
    .number({ invalid_type_error: "Enter a production year." })
    .int("Year must be a whole number.")
    .min(1980, "Year must be between 1980 and 2025.")
    .max(2025, "Year cannot exceed 2025."),
  mileage_km: z.coerce
    .number({ invalid_type_error: "Enter mileage in kilometers." })
    .int("Kilometers must be a whole number.")
    .min(100, "Mileage must be at least 100 km.")
    .max(1_000_000, "Mileage cannot exceed 1,000,000 km."),
  engine_litres: z
    .union([z.literal(""), z.coerce.number()])
    .optional()
    .refine(
      (val) => val === "" || val === undefined || (val >= 0.5 && val <= 9.0),
      "Engine displacement must be between 0.5 L and 9.0 L."
    ),
  horsepower: z
    .union([z.literal(""), z.coerce.number()])
    .optional()
    .refine(
      (val) => val === "" || val === undefined || (Number.isInteger(val) && val >= 20 && val <= 1500),
      "Horsepower must be an integer between 20 and 1,500 hp."
    ),
  fuel: z.string().trim().optional().default("бензин"),
  transmission: z.string().trim().optional().default("АКПП"),
  drive: z.string().trim().optional().default("передний"),
  steering: z.string().trim().optional().default("левый"),
  body_type: z.string().trim().optional().default("седан"),
  color: z.string().trim().optional().default("черный"),
  trim: z.string().trim().max(120).optional().default(""),
  region: z.string().trim().optional().default("Москва"),
  city: z.string().trim().optional().default("Москва"),
  needs_repair: z.boolean().optional().default(false),
});

export type RuEstimateFormValues = z.input<typeof ruEstimateFormSchema>;
export type RuEstimateFormParsed = z.output<typeof ruEstimateFormSchema>;
