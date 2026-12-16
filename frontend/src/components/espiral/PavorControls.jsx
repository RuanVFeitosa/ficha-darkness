import { EspiralDie } from "./EspiralDice";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import DarknessColorPicker from "../ui/DarknessColorPicker";

export function pavorColorsStyle(colors) {
  return {
    "--pavor-primary": colors?.primary || "#db5b52",
    "--pavor-glow": colors?.glow || "#e14d43",
  };
}

export default function PressureControls({ sheet, setSheet, rolling }) {
  const [choosing, setChoosing] = useState(false);
  const [initialDie, setInitialDie] = useState(6);
  const [colors, setColors] = useState({ primary: "#db5b52", glow: "#e14d43" });
  const steps = [4, 6, 8, 10, 12];
  const pressure = sheet.oppositionPressure;
  const currentIndex = steps.indexOf(pressure?.intensity);
  const active = currentIndex >= 0;
  function activate(sides, colors) {
    setSheet((previous) => ({
      ...previous,
      oppositionPressure: {
        ...previous.oppositionPressure,
        intensity: sides,
        ...(colors ? { colors } : {}),
      },
    }));
    setChoosing(false);
  }
  function chooseDie(sides) {
    if (rolling) return;
    if (!pressure?.colors) {
      setInitialDie(sides);
      setChoosing(true);
      return;
    }
    activate(sides);
  }
  return (
    <section
      className="pd-pavor-control"
      aria-label="Pressão"
      title={
        active
          ? "A Pressão pode ocupar o espaço de Impulso."
          : "Escolha um dado para usar Pressão como Impulso."
      }
    >
      <p>
        {active
          ? "A Pressão pode ocupar o espaço de Impulso."
          : "Escolha um dado para usar Pressão como Impulso."}
      </p>
      
      <div className="pd-pavor-meter-heading">
        <span>III / PRESSÃO</span>
      </div>
      <div
        className="pd-pavor-seals"
        role="group"
        aria-label="Graus de Pressão"
      >
        {steps.map((sides, index) => {
          const cost = Math.max(0, currentIndex - index);
          return (
            <button
              type="button"
              key={sides}
              className={`${active && index <= currentIndex ? "is-filled " : ""}${active && index === currentIndex ? "is-current" : ""}`}
              aria-label={`Pressão d${sides}${cost ? ` · reduzir narrativamente` : ""}`}
              aria-pressed={Boolean(active && sides === pressure.intensity)}
              title={
                !active
                  ? `Ativar Pressão com dado de ${sides} faces`
                  : cost
                    ? `Reduzir narrativamente`
                    : `Pressão de ${sides} faces`
              }
              disabled={rolling}
              onClick={() => chooseDie(sides)}
            >
              <svg viewBox="0 0 44 52" aria-hidden="true">
                <path d="M22 3 41 26 22 49 3 26Z" />
                <path d="M22 13 32 26 22 39 12 26Z" />
              </svg>
              <span>
                <EspiralDie sides={sides} />
              </span>
            </button>
          );
        })}
      </div>
      {active && (
        <div className="pd-pavor-meter-footer">
          <button
            type="button"
            disabled={rolling}
            onClick={() => {
              setInitialDie(pressure.intensity);
              setColors(pressure.colors || colors);
              setChoosing(true);
            }}
          >
            Editar cores
          </button>
          <button type="button" disabled={rolling} onClick={() => activate(0)}>
            Encerrar Pressão
          </button>
        </div>
      )}
      {choosing &&
        createPortal(
          <div
            className="espiral-app protocolo-app pd-pavor-portal"
            style={{
              display: "contents",
              "--es-text": sheet.temaFicha?.texto || "#e9e4da",
              "--es-bg": sheet.temaFicha?.fundo || "#080808",
              "--es-line": sheet.temaFicha?.borda || "#34302d",
              "--es-surface": sheet.temaFicha?.secundaria || "#10100f",
            }}
          >
            <div
              className="es-roll-modal-backdrop pd-pavor-color-backdrop"
              onKeyDown={(event) => {
                if (event.key === "Escape") setChoosing(false);
              }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setChoosing(false);
              }}
            >
              <section
                className="es-attribute-picker pd-pavor-colors"
                role="dialog"
                aria-modal="true"
                aria-labelledby="pd-pavor-colors-title"
                style={pavorColorsStyle(colors)}
              >
                <span className="es-eyebrow">PERSONALIZAR PRESSÃO</span>
                <h2 id="pd-pavor-colors-title">Sua Pressão</h2>
                <p>
                  Escolha as cores do halo e dos dados. Elas ficam salvas neste
                  personagem.
                </p>
                <div className="pd-pavor-color-preview" aria-hidden="true">
                  <i>
                    <EspiralDie sides={initialDie} />
                  </i>
                  <span>PRESSÃO</span>
                </div>
                <div className="pd-pavor-color-fields">
                  <DarknessColorPicker
                    label="Cor dos dados"
                    value={colors.primary}
                    onChange={(primary) =>
                      setColors((previous) => ({ ...previous, primary }))
                    }
                  />
                  <DarknessColorPicker
                    label="Cor do halo"
                    value={colors.glow}
                    onChange={(glow) =>
                      setColors((previous) => ({ ...previous, glow }))
                    }
                  />
                </div>
                <div className="es-attribute-picker-actions">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setChoosing(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="confirm"
                    onClick={() => activate(initialDie, colors)}
                  >
                    Salvar e ativar Pressão
                  </button>
                </div>
              </section>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
