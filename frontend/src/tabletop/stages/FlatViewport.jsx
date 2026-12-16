import React, { useLayoutEffect, useRef, useState } from 'react';

export default function FlatViewport({ ratio, children }) {
  const viewport = useRef(null);
  const [zoom, setZoom] = useState(1);
  const focus = useRef([0.5, 0.5]);
  function adjust(value) {
    const area = viewport.current;
    focus.current = [(area.scrollLeft + area.clientWidth / 2) / area.scrollWidth,
      (area.scrollTop + area.clientHeight / 2) / area.scrollHeight];
    setZoom(value);
  }
  useLayoutEffect(() => {
    const area = viewport.current;
    area.scrollLeft = area.scrollWidth * focus.current[0] - area.clientWidth / 2;
    area.scrollTop = area.scrollHeight * focus.current[1] - area.clientHeight / 2;
  }, [zoom]);
  return <>
    <div className="ud-viewport" ref={viewport}>
      <div className="ud-scroll" style={{ '--ratio': ratio, '--zoom': zoom }}>{children}</div>
    </div>
    <div className="ud-zoom" aria-label="Zoom local">
      <button type="button" aria-label="Diminuir zoom" disabled={zoom <= 1} onClick={() => adjust(zoom - 0.5)}>−</button>
      <button type="button" aria-label="Restaurar zoom" onClick={() => adjust(1)}>{zoom * 100}%</button>
      <button type="button" aria-label="Aumentar zoom" disabled={zoom >= 3} onClick={() => adjust(zoom + 0.5)}>+</button>
    </div>
  </>;
}
