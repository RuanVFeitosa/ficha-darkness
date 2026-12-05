import React from 'react';
import RollingDie from '../espiral/RollingDie';
import ElementSymbol from './ElementSymbol';

const signed = value => value < 0 ? String(value) : `+${value}`;

export default function OrdemRollResult({ result, onClose }) {
  const element = result.element?.toLowerCase();
  const chosenIndex = result.dice?.indexOf(result.chosen) ?? -1;
  return <section className="os-roll-result" data-element={element} aria-label="Rolagem de Ordem"
    style={element ? { '--os-roll-texture': `url("/ordem-texturas/${element}.jpg")` } : undefined}>
    <header>
      <ElementSymbol element={element} />
      <h2>{result.title}</h2>
      <button type="button" aria-label="Fechar resultado" onClick={onClose}>×</button>
    </header>
    {result.error ? <p role="alert">{result.error}</p> : <>
      <ol className="os-roll-dice" aria-label="Dados rolados">
        {result.dice.map((value, index) => <li key={index} data-chosen={index === chosenIndex}
          data-discarded={chosenIndex !== -1 && chosenIndex !== index}>
          <RollingDie sides={result.sides ?? 20} value={value} rolling={false} index={index} />
          {index === chosenIndex && <small>{result.lowest ? 'Menor dado' : 'Maior dado'}</small>}
        </li>)}
      </ol>
      <div className="os-roll-total" role="status">
        <span>Total{result.bonus ? ` · Bônus ${signed(result.bonus)}` : ''}{result.multiplier && ` · ×${result.multiplier}`}</span>
        <output aria-label="Resultado da rolagem">{result.total}</output>
      </div>
    </>}
  </section>;
}
