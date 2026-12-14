"use client";

import { useState } from "react";
import type { Preferences } from "@/types/user-data";
import { formatMyr, formatDate } from "@/lib/format";
import { clearDemoData, EMPTY_STATE, removePriceAlert, setPreferences } from "@/lib/user-data/mutations";
import { THEME_KEY, update, useUserData } from "@/lib/user-data/store";
import { MoonIcon, SunIcon, TrashIcon } from "@/components/ui/icons";
import { buttonClass, inputClass, panelClass } from "@/components/ui/styles";

function applyTheme(theme: Preferences["theme"]) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage failures; theme still applies for this session
  }
}

export function Settings() {
  const data = useUserData();
  if (data === null) return <div className="h-64 animate-pulse rounded-xl bg-surface-2" aria-busy="true" />;

  const demoCount = data.collection.filter((e) => e.isDemo).length;

  return (
    <div className="flex flex-col gap-6">
      <section className={`${panelClass} flex flex-col gap-4 p-4 sm:p-5`} aria-labelledby="pref-heading">
        <h2 id="pref-heading" className="font-semibold">
          Preferences
        </h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Appearance</legend>
          <div className="grid grid-cols-3 gap-2 sm:w-96">
            {(
              [
                ["system", "System", null],
                ["light", "Light", SunIcon],
                ["dark", "Dark", MoonIcon],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={data.preferences.theme === value}
                onClick={() => {
                  update((s) => setPreferences(s, { theme: value }));
                  applyTheme(value);
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-medium text-fg-2 aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-canvas"
              >
                {Icon && <Icon size={16} />}
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <ContactForm initial={data.preferences.contactHandle} />
      </section>

      <section id="alerts" className={`${panelClass} flex flex-col gap-3 p-4 sm:p-5`} aria-labelledby="alerts-heading">
        <h2 id="alerts-heading" className="font-semibold">
          Price alerts
        </h2>
        {data.alerts.length === 0 ? (
          <p className="text-sm text-muted">No alerts. Set one from any card page.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.alerts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{a.cardName}</span> · {a.condition} · {a.direction}{" "}
                  {formatMyr(a.targetMyr)}
                  <span className="block text-xs text-muted">Created {formatDate(a.createdAt)}</span>
                </span>
                <button
                  type="button"
                  aria-label="Delete alert"
                  onClick={() => update((s) => removePriceAlert(s, a.id))}
                  className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-loss"
                >
                  <TrashIcon size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">Notifications will be delivered once accounts and real price feeds are live.</p>
      </section>

      <section className={`${panelClass} flex flex-col gap-3 p-4 sm:p-5`} aria-labelledby="data-heading">
        <h2 id="data-heading" className="font-semibold">
          Your data
        </h2>
        <p className="text-sm text-muted">
          Without an account, your collection and lists are saved in this browser only. Clearing browser data removes
          them.
        </p>
        <div className="flex flex-wrap gap-2">
          {demoCount > 0 && (
            <button type="button" onClick={() => update(clearDemoData)} className={buttonClass("secondary")}>
              Remove demo cards ({demoCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Delete your collection, lists and alerts from this device? This can't be undone.")) {
                update(() => ({ ...EMPTY_STATE, preferences: data.preferences }));
              }
            }}
            className={buttonClass("danger")}
          >
            Delete all my data
          </button>
        </div>
      </section>
    </div>
  );
}

function ContactForm({ initial }: { initial: string }) {
  const [handle, setHandle] = useState(initial);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        update((s) => setPreferences(s, { contactHandle: handle.trim().slice(0, 80) }));
        setSaved(true);
      }}
    >
      <label htmlFor="contact" className="text-sm font-medium">
        Contact for WTB/WTS posts
      </label>
      <div className="flex gap-2">
        <input
          id="contact"
          value={handle}
          onChange={(e) => {
            setHandle(e.target.value);
            setSaved(false);
          }}
          maxLength={80}
          placeholder="e.g. @yourhandle or WhatsApp 01x-xxx xxxx"
          className={inputClass}
        />
        <button type="submit" className={buttonClass("secondary")}>
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      <p className="text-xs text-muted">Shown on generated posts. Stored only on this device.</p>
    </form>
  );
}
