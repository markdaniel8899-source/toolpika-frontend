"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import { saveSettings } from "@/app/admin/actions";
import { setTheme } from "@/lib/theme";

export interface SettingsCopy {
  siteTitle: string;
  siteNameLabel: string;
  siteUrlLabel: string;
  siteUrlHint: string;
  socialTitle: string;
  socialHint: string;
  socialGithub: string;
  socialX: string;
  socialLinkedIn: string;
  themeTitle: string;
  themeHint: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  save: string;
  saving: string;
  errorSave: string;
  saved: string;
}

function SubmitButton({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="ap-btn ap-btn--primary">
      {pending ? pendingLabel : label}
    </button>
  );
}

const THEME_OPTIONS = [
  { value: "system", icon: Monitor },
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
] as const;

export function SettingsForm({
  values,
  copy,
}: {
  values: {
    siteName: string;
    siteUrl: string;
    socialGithub: string;
    socialX: string;
    socialLinkedIn: string;
    themeDefault: string;
  };
  copy: SettingsCopy;
}) {
  const [state, formAction] = useActionState(saveSettings, {
    status: "idle" as const,
  });
  const [themeDefault, setThemeDefault] = useState(values.themeDefault);

  function applyThemeDefault(value: string) {
    setThemeDefault(value);
    if (value === "system") {
      try {
        localStorage.removeItem("theme");
      } catch {
        // Storage may be blocked by the browser.
      }
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      setTheme(systemDark ? "dark" : "light", false);
      return;
    }
    setTheme(value === "dark" ? "dark" : "light");
  }

  const themeLabels: Record<string, string> = {
    system: copy.themeSystem,
    light: copy.themeLight,
    dark: copy.themeDark,
  };

  return (
    <form action={formAction} className="flex flex-col gap-9">
      <fieldset className="ap-fieldset">
        <legend>{copy.siteTitle}</legend>
        <div className="ap-form-grid">
          <label className="ap-field" htmlFor="settings-site-name">
            <span className="ap-label">{copy.siteNameLabel}</span>
            <input
              id="settings-site-name"
              name="siteName"
              defaultValue={values.siteName}
              className="ap-input"
            />
          </label>

          <div className="ap-field">
            <label className="ap-label" htmlFor="settings-site-url">
              {copy.siteUrlLabel}
            </label>
            <input
              id="settings-site-url"
              name="siteUrl"
              type="url"
              defaultValue={values.siteUrl}
              className="ap-input"
            />
            <span className="ap-hint">{copy.siteUrlHint}</span>
          </div>
        </div>
      </fieldset>

      <fieldset className="ap-fieldset">
        <legend>{copy.socialTitle}</legend>
        <p className="ap-hint mb-4">{copy.socialHint}</p>
        <div className="ap-form-grid--three">
          {(
            [
              ["socialGithub", copy.socialGithub, values.socialGithub],
              ["socialX", copy.socialX, values.socialX],
              ["socialLinkedIn", copy.socialLinkedIn, values.socialLinkedIn],
            ] as const
          ).map(([name, label, value]) => (
            <label key={name} className="ap-field" htmlFor={`settings-${name}`}>
              <span className="ap-label">{label}</span>
              <input
                id={`settings-${name}`}
                name={name}
                type="url"
                defaultValue={value}
                className="ap-input"
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="ap-fieldset">
        <legend>{copy.themeTitle}</legend>
        <p className="ap-hint mb-4">{copy.themeHint}</p>
        <div className="ap-form-grid--three">
          {THEME_OPTIONS.map(({ value, icon: Icon }) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--ap-line)] bg-[var(--ap-field)] px-4 py-3.5 text-sm font-semibold transition-colors hover:border-[var(--ap-accent)] has-[:checked]:border-[var(--ap-accent)] has-[:checked]:bg-[var(--ap-accent-soft)]"
            >
              <input
                type="radio"
                name="themeDefault"
                value={value}
                checked={themeDefault === value}
                onChange={() => applyThemeDefault(value)}
                className="h-4 w-4 accent-[var(--ap-accent)]"
              />
              <Icon className="h-4 w-4 text-[var(--ap-muted)]" aria-hidden="true" />
              {themeLabels[value]}
            </label>
          ))}
        </div>
      </fieldset>

      {state.status === "error" ? (
        <p role="alert" className="ap-alert ap-alert--error">
          {copy.errorSave}
        </p>
      ) : null}
      {state.status === "success" ? (
        <p role="status" className="ap-alert ap-alert--success">
          {copy.saved}
        </p>
      ) : null}

      <div className="ap-form-actions">
        <SubmitButton label={copy.save} pendingLabel={copy.saving} />
      </div>
    </form>
  );
}
