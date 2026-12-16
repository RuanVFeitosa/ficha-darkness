import React, { useLayoutEffect, useRef, useState } from 'react';

const timing = { duration: 220, easing: 'cubic-bezier(.25,.8,.3,1)' };

function canAnimate(node) {
  return node?.animate && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Keep the native summary keyboard behavior and the content visible until collapse finishes.
export function AnimatedDetails(props) {
  const running = useRef(null);
  useLayoutEffect(() => () => running.current?.cancel(), []);

  function toggle(event) {
    const node = event.currentTarget;
    if (event.defaultPrevented || event.target.closest('summary')?.parentElement !== node || !canAnimate(node)) return;
    event.preventDefault();
    const expanding = !node.open || node.hasAttribute('data-closing');
    const start = node.offsetHeight;
    running.current?.cancel();
    node.open = expanding;
    const end = node.offsetHeight;
    node.open = true;
    node.toggleAttribute('data-closing', !expanding);
    const animation = node.animate([
      { height: start + 'px', overflow: 'hidden' },
      { height: end + 'px', overflow: 'hidden' },
    ], timing);
    running.current = animation;
    animation.onfinish = () => {
      if (running.current !== animation) return;
      node.open = expanding;
      node.removeAttribute('data-closing');
      running.current = null;
    };
  }

  return <details {...props} onClick={toggle} />;
}

// The last rendered panel stays inert during its exit. No extra layout wrapper.
export function Reveal({ children, floating = false }) {
  const node = useRef(null);
  const previous = useRef(null);
  const running = useRef(null);
  const [mounted, setMounted] = useState(false);
  const open = Boolean(children);

  useLayoutEffect(() => {
    if (open) previous.current = children;
  }, [open, children]);

  useLayoutEffect(() => () => running.current?.cancel(), []);

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    if (!canAnimate(element)) {
      setMounted(false);
      return;
    }
    if (open) setMounted(true);
    const style = getComputedStyle(element);
    const start = running.current && { height: style.height, opacity: style.opacity, transform: style.transform };
    running.current?.cancel();
    const collapsed = floating
      ? { transform: 'translateY(-4px) scale(.96)', opacity: 0 }
      : { height: '0px', opacity: 0, marginBlock: '0px', paddingBlock: '0px', overflow: 'hidden' };
    const expanded = floating
      ? { transform: 'none', opacity: 1 }
      : { height: element.offsetHeight + 'px', opacity: 1, marginBlock: style.marginBlock, paddingBlock: style.paddingBlock, overflow: 'hidden' };
    const animation = element.animate([
      { ...(open ? collapsed : expanded), ...start }, open ? expanded : collapsed,
    ], { ...timing, duration: floating ? 150 : timing.duration });
    running.current = animation;
    animation.onfinish = () => {
      if (running.current !== animation) return;
      running.current = null;
      if (!open) {
        previous.current = null;
        setMounted(false);
      }
    };
  }, [open, floating]);

  const panel = children || (mounted && previous.current);
  return panel ? React.cloneElement(panel, { ref: node, inert: !open }) : null;
}
