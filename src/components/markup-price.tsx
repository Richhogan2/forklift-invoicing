import { useState } from "react";
import { Field } from "@/components/ui";
import { decimalText, MAX_MONEY } from "@/lib/shop/fields";
import { MARKUP_PRESETS, billedFromCost, money, round2 } from "@/lib/shop/money";

const inputClass = "min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink tabular-nums";

export type MarkupValue = { cost: number; markup: number; price: number; complete: boolean };

function moneyOrZero(raw: string): number {
  if (raw.trim() === "" || raw === ".") return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(MAX_MONEY, round2(parsed));
}

export function MarkupPrice({ initial, onChange }: { initial: MarkupValue; onChange: (next: MarkupValue) => void }) {
  const preset = (MARKUP_PRESETS as readonly number[]).includes(initial.markup);
  const [costText, setCostText] = useState(initial.cost ? String(initial.cost) : "");
  const [custom, setCustom] = useState(initial.markup > 0 && !preset ? String(initial.markup) : "");
  const [markup, setMarkup] = useState(initial.markup);
  const [priceText, setPriceText] = useState(initial.price ? String(initial.price) : "");

  function publish(cost: number, nextMarkup: number, price: number, complete: boolean) {
    onChange({ cost, markup: nextMarkup, price, complete });
  }

  function applyCost(raw: string) {
    const text = decimalText(raw);
    setCostText(text);
    const cost = moneyOrZero(text);
    const price = billedFromCost(cost, markup);
    setPriceText(price ? String(price) : "");
    publish(cost, markup, price, text.trim() !== "");
  }

  function applyMarkup(nextMarkup: number, customText: string) {
    const cost = moneyOrZero(costText);
    const price = billedFromCost(cost, nextMarkup);
    setMarkup(nextMarkup);
    setCustom(customText);
    setPriceText(price ? String(price) : "");
    publish(cost, nextMarkup, price, costText.trim() !== "");
  }

  function applyBilled(raw: string) {
    const text = decimalText(raw);
    setPriceText(text);
    publish(moneyOrZero(costText), markup, moneyOrZero(text), costText.trim() !== "");
  }

  return (
    <div className="grid gap-2">
      <Field label="Company cost" required>
        <input
          value={costText}
          onChange={(event) => applyCost(event.target.value)}
          inputMode="decimal"
          placeholder="0.00"
          required
          aria-label="Company cost"
          className={`${inputClass} bg-required`}
        />
      </Field>
      <div>
        <p className="mb-2 text-sm font-medium text-ink">Markup</p>
        <div className="grid grid-cols-4 gap-2">
          {MARKUP_PRESETS.map((pct) => {
            const selected = markup === pct && custom.trim() === "";
            return (
              <button
                key={pct}
                type="button"
                aria-pressed={selected}
                onClick={() => applyMarkup(pct, "")}
                className={
                  selected
                    ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                    : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
                }
              >
                {pct}%
              </button>
            );
          })}
        </div>
      </div>
      <Field label="Custom markup %">
        <input
          value={custom}
          onChange={(event) => {
            const text = decimalText(event.target.value, 1000);
            applyMarkup(moneyOrZero(text), text);
          }}
          inputMode="decimal"
          placeholder="Other %"
          aria-label="Custom markup percent"
          className={inputClass}
        />
      </Field>
      <Field label="Billed price">
        <input
          value={priceText}
          onChange={(event) => applyBilled(event.target.value)}
          inputMode="decimal"
          placeholder="0.00"
          aria-label="Billed price"
          className={inputClass}
        />
      </Field>
      <p className="text-sm text-muted">
        Billed {money(moneyOrZero(priceText))} is the company cost plus the markup. The customer is charged the billed price.
      </p>
    </div>
  );
}
