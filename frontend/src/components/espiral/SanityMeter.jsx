import React, { useLayoutEffect, useRef, useState } from "react";
import "./SanityMeter.css";

export default function SanityMeter({ value, maximum, protocol, dossier, onChange }) {
  const previous = useRef(value);
  const [breaking, setBreaking] = useState(false);
  const collapsed = protocol && value === 0;

  useLayoutEffect(() => {
    const justCollapsed = collapsed && previous.current > 0;
    previous.current = value;
    if (!justCollapsed || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      setBreaking(false);
      return;
    }
    setBreaking(true);
    const timer = window.setTimeout(() => setBreaking(false), 1100);
    return () => window.clearTimeout(timer);
  }, [collapsed, value]);

  return (
    <div className="hero-vital hero-sanity"
      data-state={value === 0 ? "empty" : value < 5 ? "low" : value === 5 ? "half" : "stable"}>
      <div className="hero-dots" data-breaking={breaking || undefined}
        style={dossier ? { "--reserve-max": maximum } : undefined}>
        <span>SANIDADE</span>
        {collapsed && <span className="pd-reserve-condition" role="status">Colapso</span>}
        {Array.from({ length: maximum }, (_, i) => (
          <button key={i} type="button" aria-label={"Sanidade " + (i + 1)}
            aria-pressed={i < value} className={i < value ? "on" : ""}
            onClick={() => onChange(i < value ? i : i + 1)}>
            {breaking && (
              <span className="sanity-glass" aria-hidden="true"
                style={{ "--delay": (300 * i / Math.max(1, maximum - 1)) + "ms" }}>
                <i /><i /><i /><i /><i />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
