import type { Locale } from "@/lib/locales";

/**
 * Sentences the API returns in `detail`, keyed by the exact English text
 * (without its final period), with their four translations. English is the
 * wire value and is shown as sent.
 */
export type ServerMessages = Record<string, Record<Exclude<Locale, "en">, string>>;

/** Request field names as a person sees them on the form. */
export type FieldLabels = Record<string, Record<Locale, string>>;
