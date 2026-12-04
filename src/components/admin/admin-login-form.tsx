"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { adminLogin, type AdminLoginState } from "@/app/admin/actions";

export interface AdminLoginCopy {
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  submit: string;
  sending: string;
  backToSite: string;
  errorGeneric: string;
  errorInvalid: string;
  errorMissingFields: string;
  errorMissingConfig: string;
}

function SubmitButton({ copy }: { copy: AdminLoginCopy }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="ap-btn ap-btn--primary ap-login-submit"
    >
      {pending ? copy.sending : copy.submit}
      <ArrowRight aria-hidden="true" />
    </button>
  );
}

const initialState: AdminLoginState = { status: "idle" };

export function AdminLoginForm({ copy }: { copy: AdminLoginCopy }) {
  const [state, formAction] = useActionState(adminLogin, initialState);

  const error = ((): string | null => {
    if (state.status !== "error" || !state.message) return null;
    switch (state.message) {
      case "missing_fields":
        return copy.errorMissingFields;
      case "missing_config":
        return copy.errorMissingConfig;
      case "invalid_credentials":
        return copy.errorInvalid;
      default:
        return copy.errorGeneric;
    }
  })();

  return (
    <>
      <form action={formAction} className="ap-login-form">
        <label className="ap-field" htmlFor="admin-email">
          <span className="ap-label">{copy.emailLabel}</span>
          <span className="ap-login-input">
            <Mail aria-hidden="true" />
            <input
              id="admin-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder={copy.emailPlaceholder}
              className="ap-input"
            />
          </span>
        </label>

        <label className="ap-field" htmlFor="admin-password">
          <span className="ap-label">{copy.passwordLabel}</span>
          <span className="ap-login-input">
            <LockKeyhole aria-hidden="true" />
            <input
              id="admin-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder={copy.passwordPlaceholder}
              className="ap-input"
            />
          </span>
        </label>

        {error ? (
          <p role="alert" className="ap-alert ap-alert--error">
            {error}
          </p>
        ) : null}

        <SubmitButton copy={copy} />
      </form>

      <p className="ap-login-foot">
        <Link href="/">{copy.backToSite}</Link>
      </p>
    </>
  );
}
