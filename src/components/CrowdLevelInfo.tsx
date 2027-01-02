/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useId, useRef, useState } from "react";
import { Info, X } from "lucide-react";
import { CROWD_DISCLAIMER, type CrowdLevel } from "../utils/crowdComfort";
import { useOutsideClick } from "../hooks/useOutsideClick";

const LEGEND: Array<{ level: CrowdLevel; dotClass: string; textClass: string; meaning: string }> = [
  {
    level: "Low",
    dotClass: "bg-emerald-400",
    textClass: "text-emerald-300",
    meaning: "Off-peak departure window.",
  },
  {
    level: "Moderate",
    dotClass: "bg-amber-400",
    textClass: "text-amber-300",
    meaning:
      "Counter-peak or unknown direction during a peak, a weekend peak-direction trip, or an unparsable departure time.",
  },
  {
    level: "High",
    dotClass: "bg-rose-400",
    textClass: "text-rose-300",
    meaning:
      "Weekday peak-direction travel: inbound in the morning peak (08:00–11:00 IST) or outbound in the evening peak (17:30–21:00 IST).",
  },
];

/**
 * Small (i) popover next to crowd labels with the level legend and the
 * methodology behind the estimate. The wording mirrors
 * `estimateCrowdComfort` exactly: the badges are schedule heuristics, not
 * live sensor readings, and inputs the estimator does not use are named as
 * such instead of being implied.
 *
 * Interaction: opens on keyboard focus or click, toggles with click or
 * Enter, and closes with Escape, the close button, blur, or an outside
 * pointer press. A mouse press focuses the button before the click lands,
 * so that first click must not immediately toggle the popover shut again.
 */
export function CrowdLevelInfo({ align = "left" }: { align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  // Set when the user explicitly closes while the trigger keeps focus, so
  // the returning focus does not reopen the popover. Cleared on blur.
  const suppressFocusOpenRef = useRef(false);
  // Set on a pointer press that started while closed: the focus event from
  // that press opens the popover, and the click that follows is the same
  // gesture, not a request to close it.
  const pointerOpenedRef = useRef(false);

  const close = (returnFocus: boolean) => {
    suppressFocusOpenRef.current = true;
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useOutsideClick(rootRef, () => setOpen(false), open);

  return (
    <span
      ref={rootRef}
      className="relative inline-flex shrink-0 align-middle"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
          suppressFocusOpenRef.current = false;
          pointerOpenedRef.current = false;
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label="Crowd level legend and methodology"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        onPointerDown={() => {
          if (!open) pointerOpenedRef.current = true;
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (pointerOpenedRef.current) {
            pointerOpenedRef.current = false;
            suppressFocusOpenRef.current = false;
            setOpen(true);
            return;
          }
          if (open) {
            close(false);
          } else {
            suppressFocusOpenRef.current = false;
            setOpen(true);
          }
        }}
        onFocus={() => {
          if (!suppressFocusOpenRef.current) setOpen(true);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-white/10 text-slate-300 backdrop-blur transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
      >
        <Info size={12} aria-hidden="true" />
      </button>
      {open && (
        <span
          id={popoverId}
          role="dialog"
          aria-label="Crowd level legend and methodology"
          className={`absolute top-full z-50 mt-2 block w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-slate-950/85 p-3 text-left shadow-2xl backdrop-blur-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <span className="mb-1 flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold text-white">
              Crowd level legend &amp; methodology
            </span>
            <button
              type="button"
              aria-label="Close crowd level legend"
              onClick={(e) => {
                e.stopPropagation();
                close(true);
              }}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
          <span className="mb-2 block text-[11px] leading-relaxed text-slate-300">
            {CROWD_DISCLAIMER} There is no live sensor feed behind these badges, and the
            estimator has no Critical crowd level.
          </span>
          <span className="block space-y-1.5">
            {LEGEND.map(({ level, dotClass, textClass, meaning }) => (
              <span key={level} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
                <span aria-hidden="true" className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                <span>
                  <strong className={textClass}>{level}</strong> — {meaning}
                </span>
              </span>
            ))}
          </span>
          <span className="mt-2 block border-t border-white/10 pt-2 text-[11px] leading-relaxed text-slate-400">
            How it is worked out: the departure time is checked against the two peak windows,
            and direction is inferred only when both stations sit on the same Central, Western,
            or Harbour corridor. Service type is named in the reason text but does not change
            the level. Active disruptions and waterlogging are shown separately and do not add
            a penalty to this badge.
          </span>
        </span>
      )}
    </span>
  );
}
