"use client";

import { type KeyboardEvent, useState } from "react";
import { DecodePanel } from "./DecodePanel";
import { EncodePanel } from "./EncodePanel";

const TABS = [
  { id: "encode", label: "File to chess", Panel: EncodePanel },
  { id: "decode", label: "Chess to file", Panel: DecodePanel },
];

export function Tabs() {
  const [active, setActive] = useState("encode");

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next = active === "encode" ? "decode" : "encode";
    setActive(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Direction" className="flex border-b border-line" onKeyDown={onKeyDown}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={active === id}
            aria-controls={`panel-${id}`}
            tabIndex={active === id ? 0 : -1}
            onClick={() => setActive(id)}
            className={`-mb-px cursor-pointer border-b-2 px-4 py-2 font-medium ${
              active === id ? "border-accent" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Both panels stay mounted so switching tabs keeps their results. */}
      {TABS.map(({ id, Panel }) => (
        <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={active !== id}>
          <Panel />
        </div>
      ))}
    </div>
  );
}
