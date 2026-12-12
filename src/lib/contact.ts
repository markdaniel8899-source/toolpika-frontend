/**
 * Public contact details.
 *
 * Only a dedicated support address is shown by default. A personal phone
 * number is never published unless it is explicitly configured in the
 * environment, so deployment owners keep control of what appears in public.
 */
const DEFAULT_SUPPORT_EMAIL = "support@toolpika.com";

export function getSupportEmail(): string {
  const configured = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return configured || DEFAULT_SUPPORT_EMAIL;
}

export function getPublicPhone(): string | undefined {
  const configured = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim();
  return configured || undefined;
}
