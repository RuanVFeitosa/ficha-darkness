import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Inexistir.css';

const frases = [
  'Seu personagem foi Inexistido',
  'Nada disso terá existido',
  'Ninguém se lembra do seu nome',
  'Seu lugar na fotografia sempre esteve vazio',
  'Até a sua ausência foi esquecida',
  'Nunca houve ninguém ali',
];

export default function Inexistir({ onClose }) {
  const dialog = useRef(null);
  const [frase] = useState(() => frases[Math.floor(Math.random() * frases.length)]);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
    return () => element.close?.();
  }, []);

  return createPortal(
    <dialog className="ordem-inexistir" ref={dialog} onCancel={onClose} aria-labelledby="inexistir-frase">
      <img src="/ordem-texturas/inexistir.png" alt="" />
      <h2 id="inexistir-frase">{frase}</h2>
      <button type="button" onClick={onClose}>Voltar aos agentes</button>
    </dialog>,
    document.body
  );
}
