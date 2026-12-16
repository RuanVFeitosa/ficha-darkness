import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AnimatedDetails, Reveal } from './Disclosure';

const originalAnimate = Element.prototype.animate;
const originalMatchMedia = window.matchMedia;
let animations;

beforeEach(() => {
  animations = [];
  window.matchMedia = () => ({ matches: false });
  Element.prototype.animate = () => {
    const animation = { cancel: jest.fn() };
    animations.push(animation);
    return animation;
  };
});

afterEach(() => {
  Element.prototype.animate = originalAnimate;
  window.matchMedia = originalMatchMedia;
});

test('inverte um fechamento em curso sem esconder o conteúdo reaberto', () => {
  render(<AnimatedDetails><summary>Resumo</summary><p>Texto</p></AnimatedDetails>);
  const summary = screen.getByText('Resumo');
  fireEvent.click(summary);
  act(() => animations[0].onfinish());
  fireEvent.click(summary);
  expect(summary.parentElement).toHaveAttribute('data-closing');
  fireEvent.click(summary);
  expect(animations[1].cancel).toHaveBeenCalled();
  act(() => animations[1].onfinish());
  act(() => animations[2].onfinish());
  expect(summary.parentElement).toHaveAttribute('open');
  fireEvent.click(summary);
  act(() => animations[3].onfinish());
  expect(summary.parentElement).not.toHaveAttribute('open');
});

test('mantém o painel inerte até terminar a saída', () => {
  const { rerender } = render(<Reveal><article>Texto</article></Reveal>);
  act(() => animations[0].onfinish());
  rerender(<Reveal>{false}</Reveal>);
  expect(screen.getByText('Texto')).toHaveAttribute('inert');
  act(() => animations[1].onfinish());
  expect(screen.queryByText('Texto')).not.toBeInTheDocument();
});

test('respeita a preferência por movimento reduzido', () => {
  window.matchMedia = () => ({ matches: true });
  render(<><AnimatedDetails><summary>Resumo</summary></AnimatedDetails><Reveal><article>Texto</article></Reveal></>);
  fireEvent.click(screen.getByText('Resumo'));
  expect(screen.getByText('Resumo').parentElement).toHaveAttribute('open');
  expect(animations).toHaveLength(0);
});
