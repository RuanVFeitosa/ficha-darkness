import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import SanityMeter from "./SanityMeter";

test("quebra apenas ao zerar e permite recuperar durante a animação", () => {
  jest.useFakeTimers();
  const change = jest.fn();
  const meter = value => <SanityMeter protocol dossier maximum={8} value={value} onChange={change} />;
  const { container, rerender } = render(meter(0));
  const shards = () => container.querySelectorAll(".sanity-glass i");
  expect(shards()).toHaveLength(0);
  rerender(meter(4));
  rerender(meter(1));
  expect(shards()).toHaveLength(0);
  rerender(meter(0));
  expect(shards()).toHaveLength(40);
  fireEvent.click(screen.getByRole("button", { name: "Sanidade 2" }));
  expect(change).toHaveBeenCalledWith(2);
  rerender(meter(2));
  expect(shards()).toHaveLength(0);
  rerender(meter(0));
  expect(shards()).toHaveLength(40);
  act(() => jest.advanceTimersByTime(1100));
  expect(shards()).toHaveLength(0);
  expect(screen.getByRole("status")).toHaveTextContent("Colapso");
  jest.useRealTimers();
});

test("mostra Colapso sem fragmentos com movimento reduzido", () => {
  const original = window.matchMedia;
  window.matchMedia = () => ({ matches: true });
  try {
    const { container, rerender } = render(<SanityMeter protocol maximum={10} value={1} />);
    rerender(<SanityMeter protocol maximum={10} value={0} />);
    expect(container.querySelector(".sanity-glass")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Colapso");
  } finally {
    window.matchMedia = original;
  }
});
