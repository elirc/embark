/**
 * Plan, price and guarantee terms (SPEC 5.17: "price and guarantee terms read from a config
 * file"). The file is `config/pricing.json`; change it and the pricing page, the lock screen
 * and the terms page follow. It is validated at import, so a typo fails loudly in development
 * and in `npm test` rather than showing a wrong price.
 */
import { z } from "zod";
import raw from "@/config/pricing.json";

export const PricingConfigSchema = z.object({
  plan: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    tagline: z.string().min(1),
    price: z.object({
      amount: z.number().positive(),
      currency: z.string().regex(/^[A-Z]{3}$/, "an ISO 4217 code such as USD"),
      interval: z.enum(["month", "year"]),
    }),
    guarantee: z.object({
      refundDays: z.number().int().min(0).max(365),
      summary: z.string().min(1),
    }),
    includes: z.array(z.string().min(1)).min(1),
  }),
  freeTier: z.string().min(1),
});

export type PricingConfig = z.output<typeof PricingConfigSchema>;

export function parsePricingConfig(input: unknown): PricingConfig {
  const result = PricingConfigSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(`config/pricing.json is invalid: ${issues}`);
  }
  return result.data;
}

export const pricing: PricingConfig = parsePricingConfig(raw);

/** "$199", "€199", "$9.50": whole amounts without decimals. */
export function formatPrice(price: PricingConfig["plan"]["price"]): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: price.currency,
    minimumFractionDigits: Number.isInteger(price.amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(price.amount);
}

/** "$199 a year". */
export function formatPlanPrice(price: PricingConfig["plan"]["price"]): string {
  return `${formatPrice(price)} a ${price.interval}`;
}
