import React, { useState } from 'react';
import { attributes, rituals, skills, survivorStage } from '../../services/ordemSheet';
import { advanceSurvivor, survivorGains, survivorPowers, survivorTrail, survivorTrails } from '../../services/ordemSurvivor';

function Choice({ label, options, value, onChange }) {
  return <label>{label}
    <select required value={value} onChange={event => onChange(event.target.value)}>
      <option value="">Selecionar</option>
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}

export default function SurvivorProgression({ sheet, onPatch }) {
  const stage = survivorStage(sheet);
  const next = stage + 1;
  const [trail, setTrail] = useState(survivorTrail(sheet) || '');
  const [attribute, setAttribute] = useState('');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [ritual, setRitual] = useState('');
  const [preview, setPreview] = useState(null);
  const missingTrail = stage >= 2 && !survivorTrail(sheet);
  const powers = survivorPowers(trail);
  const active = powers.find(power => power.stage === (preview ?? Math.min(next, 5)));
  const skillName = id => sheet.skills[id]?.name || id;
  const allSkills = [...new Set([...skills.map(([id]) => id), ...Object.keys(sheet.skills)])];
  const available = allSkills.filter(id => next !== 4 ? !sheet.skills[id]?.rank :
    sheet.skills[id]?.rank && !['Luta', 'Pontaria'].includes(id)).map(id => [id, skillName(id)]);
  const gains = survivorGains(next, trail, attribute);
  const expert = first && second ? [first, second].map(skillName).join(' e ') : '';
  const choosingTrail = stage === 1 || missingTrail;
  const trainSkill = (trail === 'Esperto' && next === 2) || attribute === 'INT';

  function advance(event) {
    event.preventDefault();
    if (!trail) return;
    if (missingTrail) {
      onPatch({ trilha: trail, trailDefinition: null });
      return;
    }
    onPatch(advanceSurvivor(sheet, trail, {
      attribute, trained: trainSkill ? first : '', ritual, expert,
    }));
    setPreview(null);
  }

  return <div className="os-progression os-survivor">
    <form className="os-progression-panel" aria-label="Evolução de Sobrevivente" onSubmit={advance}>
      <div className="os-work-heading"><div>
        <h3>Estágio {stage} de 5</h3>
        <p>Sobrevivente · NEX {sheet.nex}%{!choosingTrail && ' · ' + trail}</p>
      </div></div>
      <progress className="os-nex-progress" value={stage} max={5} aria-label="Progresso de estágio" />
      {choosingTrail && <>
        <h3>Escolha sua trilha</h3>
        <div className="os-milestone-map" role="group" aria-label="Trilhas de Sobrevivente">
          {survivorTrails.map(name => <button type="button" key={name} aria-pressed={trail === name}
            onClick={() => { setTrail(name); setFirst(''); setPreview(2); }}>
            {name}<span>{survivorPowers(name).find(power => power.stage === 4).name}</span>
          </button>)}
        </div>
      </>}
      {!missingTrail && next === 3 && <Choice label="Aumentar atributo em +1" value={attribute} onChange={setAttribute}
        options={Object.entries(attributes).filter(([id]) => sheet.attributes[id] < 3)} />}
      {!missingTrail && trainSkill && available.length > 0 &&
        <Choice label="Treinar perícia" options={available} value={first} onChange={setFirst} />}
      {!missingTrail && trail === 'Esperto' && next === 4 && (available.length >= 2 ? <>
        <Choice label="Entendido · primeira perícia" options={available} value={first}
          onChange={id => { setFirst(id); if (id === second) setSecond(''); }} />
        <Choice label="Entendido · segunda perícia" options={available.filter(([id]) => id !== first)} value={second} onChange={setSecond} />
      </> : <p>Escolha as duas perícias de Entendido na mesa após ajustar os treinos da ficha.</p>)}
      {!missingTrail && trail === 'Esotérico' && next === 4 &&
        <Choice label="Ritual de 1º círculo" value={ritual} onChange={setRitual}
          options={rituals.filter(r => r.circle === 1 && !sheet.rituals.includes(r.name)).map(r => [r.name, r.name])} />}
      {missingTrail ? <button disabled={!trail}>Confirmar trilha</button> : stage === 5 ?
        <p>Estágio máximo alcançado.</p> : <>
          <p className="os-muted">+{gains.pv} PV · {sheet.horrorRules?.determination ?
            '+' + (2 + Number(attribute === 'PRE')) + ' PD' : '+' + gains.pe + ' PE · +2 SAN'}</p>
          <button disabled={!trail}>Avançar para o estágio {next}</button>
        </>}
    </form>
    <section className="os-progression-panel" aria-label="Habilidades por estágio">
      <h3>Habilidades por estágio</h3>
      <div className="os-milestone-map">
        {[1, 2, 3, 4, 5].map(number => <button type="button" key={number} data-reached={number <= stage}
          aria-pressed={number === (preview ?? Math.min(next, 5))} onClick={() => setPreview(number)}>
          <span>Estágio {number}</span>{powers.find(entry => entry.stage === number)?.name || 'Trilha'}
        </button>)}
      </div>
      <article className="os-progression-reading">
        {active ? <>
          <small>{active.stage <= stage && (!missingTrail || active.group === 'Classe') ? 'Adquirida' : 'Prévia'}</small>
          <h4>{active.name}</h4><p>{active.detail}</p>
          {sheet.survivorChoices?.[active.stage] && <p>{sheet.survivorChoices[active.stage]}</p>}
        </> : <p>Selecione uma trilha para ver suas habilidades.</p>}
      </article>
    </section>
  </div>;
}
