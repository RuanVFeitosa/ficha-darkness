import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiShieldOutline, mdiBone, mdiWater, mdiBrain, mdiArmFlexOutline, mdiBandage, mdiEyeOffOutline, mdiHumanHandsdown, mdiFire, mdiNeedle } from '@mdi/js';
import IntegrityHeartbeat from './IntegrityHeartbeat';
import {
  TRAUMA_REGIONS, TRAUMA_LIMIT, PHYSICAL_CONDITIONS, traumaCount, traumaState,
  isIntegrityCritical,
} from '../../utils/integrityTraumas';
import '../../styles/TraumaIntegrity.css';

const conditionIcons = {
  Fratura: mdiBone,
  Hemorragia: mdiWater,
  Concussão: mdiBrain,
  Luxação: mdiArmFlexOutline,
  'Ferimento profundo': mdiBandage,
  'Visão comprometida': mdiEyeOffOutline,
  Amputação: mdiHumanHandsdown,
  Queimadura: mdiFire,
  Perfuração: mdiNeedle,
};

const shapes = [
  'M120 18a23 23 0 1 0 0 46a23 23 0 1 0 0-46',
  'M89 82 Q120 71 151 82 L145 163 Q120 177 95 163 Z',
  'M85 83 Q70 81 64 102 L43 166 Q40 180 54 182 Q62 182 67 170 L91 108 Z',
  'M155 83 Q170 81 176 102 L197 166 Q200 180 186 182 Q178 182 173 170 L149 108 Z',
  'M94 171 L117 177 L113 232 L100 293 H76 Z',
  'M123 177 L146 171 L164 293 H140 L127 232 Z',
];

function regionProtection(protections, region) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const target = normalize(region);
  const family = target.split(' ')[0];
  const matches = protections.filter(item => normalize(item.region).split(/\s*(?:[,;/+]|\be\b)\s*/).some(part =>
    part === target || part === family || part === family + 's' || part === 'corpo inteiro'
  ));
  return matches.reduce((best, item) => protectionPoints(item) > protectionPoints(best) ? item : best, null);
}

function protectionPoints(item) {
  const value = Number(item?.value);
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export default function TraumaIntegrity({ sheet, setSheet, maximum, region, setRegion }) {
  const [note, setNote] = useState('');
  const [integrityDraft, setIntegrityDraft] = useState(null);
  const conditions = sheet.physicalConditions || [];
  const critical = isIntegrityCritical(sheet);

  function commitIntegrity() {
    if (integrityDraft === null) return;
    setIntegrityDraft(null);
    const value = Number(integrityDraft);
    if (integrityDraft.trim() === '' || !Number.isFinite(value)) return;
    setSheet(previous => ({
      ...previous,
      integrity: Math.min(maximum, Math.max(0, Math.trunc(value))),
    }));
  }

  function adjustIntegrity(change) {
    setSheet(previous => ({
      ...previous,
      integrity: Math.min(maximum, Math.max(0, Number(previous.integrity) + change)),
    }));
  }

  function toggleTrauma(part, point) {
    setRegion(part);
    setSheet(previous => ({
      ...previous,
      traumas: { ...previous.traumas, [part]: traumaCount(previous, part) === point ? point - 1 : point },
    }));
  }

  function toggleProtection(part, equipment, point) {
    setRegion(part);
    setSheet(previous => ({
      ...previous,
      protections: (previous.protections || []).map(item => {
        if (item.id !== equipment.id) return item;
        const broken = item.brokenByRegion?.[part] || [];
        const updated = broken.includes(point)
          ? broken.filter(slot => slot !== point)
          : [...broken, point];
        return { ...item, brokenByRegion: { ...item.brokenByRegion, [part]: updated } };
      }),
    }));
  }

  function addCondition(name) {
    const entry = { id: window.crypto?.randomUUID?.() || 'condition-' + Date.now() + '-' + Math.random().toString(36).slice(2), name, region, note: note.trim() };
    setSheet(previous => {
      const active = previous.physicalConditions || [];
      if (active.some(item => item.name === name && item.region === region)) return previous;
      return { ...previous, physicalConditions: [...active, entry] };
    });
    setNote('');
  }

  return <div className="pd-trauma-shell"><div className="pd-trauma-layout">
    <aside className="pd-trauma-panel">
      <IntegrityHeartbeat current={sheet.integrity} maximum={maximum} critical={critical}
        currentEditor={<input className="pd-heartbeat-current-input" type="number"
          aria-label="Integridade atual" min="0" max={maximum} step="1"
          style={{ width: (String(integrityDraft ?? sheet.integrity).length || 1) + 'ch' }}
          value={integrityDraft ?? sheet.integrity}
          onChange={event => setIntegrityDraft(event.target.value)}
          onBlur={commitIntegrity}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}/>}
      />
      <div className="pd-trauma-integrity-controls" role="group" aria-label="Ajustar Integridade">
        {[-10, -5, -1, 1, 5, 10].map(change => {
          const label = (change > 0 ? '+' : '−') + Math.abs(change);
          return <button key={change} type="button" aria-label={label + ' Integridade'}
            disabled={change < 0 ? sheet.integrity <= 0 : sheet.integrity >= maximum}
            onClick={() => adjustIntegrity(change)}>{label}</button>;
        })}
      </div>
      <h3>Condições ativas</h3>
      {!conditions.length && !TRAUMA_REGIONS.some(part => traumaCount(sheet, part) === TRAUMA_LIMIT) && <p>Nenhuma condição registrada.</p>}
      <ul className="pd-trauma-active" aria-label="Condições ativas" aria-live="polite">
        {TRAUMA_REGIONS.filter(part => traumaCount(sheet, part) === TRAUMA_LIMIT).map(part =>
          <li key={part}><strong>{part} · Incapacitada</strong><p>{['Cabeça', 'Torso'].includes(part) ? 'Estado Crítico' : 'Perda de funcionalidade'}</p></li>)}
        {conditions.map(entry => <li key={entry.id}>
          <div className="pd-condition-active-heading">
            {conditionIcons[entry.name] && <Icon path={conditionIcons[entry.name]} aria-hidden="true"/>}
            <div><strong>{entry.name}</strong><small>{entry.region}</small></div>
          </div>
          <p>{entry.note || PHYSICAL_CONDITIONS[entry.name]}</p>
          <button type="button" aria-label={'Remover ' + entry.name + ' em ' + entry.region} onClick={() => setSheet(previous => ({
            ...previous, physicalConditions: (previous.physicalConditions || []).filter(item => item.id !== entry.id),
          }))}>Remover</button>
        </li>)}
      </ul>
    </aside>
    <section className="pd-trauma-panel pd-trauma-center">
      <h3>Mapa corporal</h3>
      <div className="pd-trauma-map">
        <svg viewBox="0 0 240 312" aria-hidden="true">
          {TRAUMA_REGIONS.map((part, index) => <path key={part} d={shapes[index]}
            data-state={traumaState(traumaCount(sheet, part))} data-selected={region === part}
            onClick={() => setRegion(part)}/>)}
        </svg>
        {TRAUMA_REGIONS.map((part, index) => {
          const marks = traumaCount(sheet, part);
          const protection = regionProtection(sheet.protections || [], part);
          const points = protectionPoints(protection);
          const broken = protection?.brokenByRegion?.[part] || [];
          const remaining = points - broken.filter(point => point >= 1 && point <= points).length;
          return <div className={'pd-trauma-region region-'+index} key={part} data-state={traumaState(marks)}>
            <button type="button" className="pd-trauma-part-name"
              aria-pressed={region === part} onClick={() => setRegion(part)}>{part}</button>
            <div className="pd-trauma-mark-row">
              {points > 0 && <div className="pd-trauma-armor" role="group"
                aria-label={'Redução de dano em ' + part + ': ' + remaining}>
                {Array.from({ length: points }, (_, slot) => {
                  const point = slot + 1;
                  const isBroken = broken.includes(point);
                  return <button type="button" className="pd-trauma-protection" key={point}
                    aria-pressed={isBroken} aria-label={part + ' · Proteção ' + point}
                    title={isBroken ? 'Proteção quebrada · clique para restaurar' : 'Marcar ponto de proteção como quebrado'}
                    onClick={() => toggleProtection(part, protection, point)}>
                    <Icon path={mdiShieldOutline} aria-hidden="true"/>
                  </button>;
                })}
              </div>}
              <div className="pd-trauma-marks" role="group" aria-label={part+' · '+marks+' de 5 Traumas'}>
              {Array.from({ length: TRAUMA_LIMIT }, (_, index) => (
                <button type="button" key={index} aria-label={part+' · Trauma '+(index+1)}
                  aria-pressed={index < marks} onClick={() => toggleTrauma(part, index + 1)}/>
              ))}
            </div>
            </div>
            <small>{traumaState(marks)}</small>
          </div>;
        })}
      </div>
    </section>
    <aside className="pd-trauma-panel">
      <h3>Condições físicas</h3>
      <div className="pd-condition-picker" role="group" aria-label={'Condição para ' + region}>
        <span className="pd-condition-region">Região selecionada · {region}</span>
        <div className="pd-condition-grid">
          {Object.entries(PHYSICAL_CONDITIONS).map(([name, effect]) => {
            const active = conditions.some(item => item.name === name && item.region === region);
            return <button key={name} type="button" disabled={active} title={effect}
              onClick={() => addCondition(name)}>
              <Icon path={conditionIcons[name]} aria-hidden="true"/>
              <span>{name}</span>
            </button>;
          })}
        </div>
      </div>
      <label className="pd-condition-note">Observação para a próxima condição
        <input value={note} onChange={event => setNote(event.target.value)} placeholder="Opcional"/>
      </label>
      {!!sheet.injuries?.length && <details><summary>Registros anteriores</summary>
        <ul>{sheet.injuries.map((item, index) => <li key={item.id || index}>{item.region}{item.note ? ' · '+item.note : ''}</li>)}</ul>
      </details>}
    </aside>
  </div></div>;
}
