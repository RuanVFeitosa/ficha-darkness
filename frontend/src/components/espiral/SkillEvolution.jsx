import React, { useState } from 'react';
import { SKILLS, DOMAINS, DOMAIN_HELP, skillState, domainUseCost } from '../../utils/oppositionSkills';
import { OPPOSITION_SIDES } from '../../utils/opposition';
import EspiralDice, { EspiralDie } from './EspiralDice';
import './SkillEvolution.css';

import Icon from '@mdi/react';
import { mdiSwordCross, mdiRunFast, mdiEyeOffOutline, mdiEyeOutline, mdiMagnify, mdiCogOutline,
  mdiMedicalBag, mdiCompassOutline, mdiAccountVoice, mdiDramaMasks, mdiBrain, mdiStarFourPointsOutline } from '@mdi/js';

const icons = {
  Combate: mdiSwordCross, Atletismo: mdiRunFast, Furtividade: mdiEyeOffOutline,
  Percepção: mdiEyeOutline, Investigação: mdiMagnify, Técnica: mdiCogOutline,
  Medicina: mdiMedicalBag, Sobrevivência: mdiCompassOutline, Influência: mdiAccountVoice,
  Manipulação: mdiDramaMasks, 'Controle Mental': mdiBrain, Propósito: mdiStarFourPointsOutline,
};

const categories = OPPOSITION_SIDES.map((sides, index) => ({
  sides, next: OPPOSITION_SIDES[index + 1], cost: index + 1,
  cumulative: (index + 1) * (index + 2) / 2,
}));

function DiceStep({ sides, next }) {
  return (
    <strong className="dt-dice-step">
      <EspiralDie sides={sides} />
      {next && <> → <EspiralDie sides={next} /></>}
    </strong>
  );
}

function SkillCard({ name, sheet, busy, save }) {
  const skill = skillState(sheet, name);
  const [choice, setChoice] = useState(null);
  const mode = choice || skill.domain;
  const category = categories.find(item => item.sides === skill.impulseSides);
  const points = Number(sheet.evolution?.points) || 0;

  function purchase(label, cost, changes) {
    if (busy || points < cost) return;
    save({
      ...sheet,
      evolution: { ...sheet.evolution, points: points - cost },
      oppositionSkills: {
        ...sheet.oppositionSkills,
        [name]: { ...sheet.oppositionSkills?.[name], ...skill, ...changes },
      },
    }, name + ' · ' + label + ' (−' + cost + ' PT)');
  }

  return (
    <article className="dt-resource-card dt-skill" aria-label={name}>
      <header>
        <span className="dt-skill-icon"><Icon path={icons[name]} size={1.05}/></span>
        <div><h2>{name}</h2><span>{skill.domain}</span></div>
        <small>{String(SKILLS.indexOf(name) + 1).padStart(2, '0')}</small>
      </header>
      {['domain', 'impulse'].map(kind => {
        const label = kind === 'domain' ? 'Reserva de Domínio' : 'Reserva de Impulso';
        const max = skill[kind + 'Max'];
        const remaining = skill[kind + 'Remaining'];
        return (
          <div className="dt-invest" key={kind}>
            <div>{label}</div><strong>{max < 99 ? max + ' → ' + (max + 1) : max}</strong>
            <button type="button" disabled={busy || points < 1 || max >= 99}
              aria-label={'Aumentar ' + label + ' de ' + name + ' por 1 PT'}
              onClick={() => purchase(label + ' +1', 1, {
                [kind + 'Max']: max + 1, [kind + 'Remaining']: remaining + 1,
              })}>{max >= 99 ? 'Máximo' : '+1 · 1 PT'}</button>
          </div>
        );
      })}
      <div className="dt-invest">
        <div>Categoria de Impulso</div><DiceStep sides={category.sides} next={category.next} />
        <button type="button" disabled={busy || !category.next || points < category.cost}
          aria-label={category.next ? 'Evoluir ' + name + ' para D' + category.next + ' por ' + category.cost + ' PT' : name + ' em D12'}
          onClick={() => purchase('Impulso de ' + category.next + ' faces', category.cost, { impulseSides: category.next })}>
          {category.next ? '↑ ' + category.cost + ' PT' : 'Máximo'}
        </button>
      </div>
      <label className="dt-mode">Modalidade de Domínio
        <select aria-label={'Modalidade de Domínio de ' + name} value={mode} disabled={busy}
          onChange={event => setChoice(event.target.value)}>
          {DOMAINS.map(item => <option key={item} value={item}>{item}{item === skill.domain ? ' · atual' : ''}</option>)}
        </select>
      </label>
      <p><EspiralDice value={DOMAIN_HELP[mode]} /></p>
      <div className="dt-invest dt-mode-cost">
        <span>{domainUseCost(mode) === 2 ? '2 Domínios' : '1 Domínio'} por uso</span>
        <button type="button" disabled={busy || points < 1 || mode === skill.domain}
          aria-label={'Trocar modalidade de ' + name + ' por 1 PT'}
          onClick={() => purchase(mode, 1, { domain: mode, domainCost: domainUseCost(mode) })}>
          Trocar · 1 PT
        </button>
      </div>
    </article>
  );
}

export default function SkillEvolution(props) {
  const selected = new URLSearchParams(window.location.search).get('pericia');
  const names = SKILLS.includes(selected) ? [selected, ...SKILLS.filter(name => name !== selected)] : SKILLS;
  return (
    <section aria-label="Evolução de perícias">
      <div className="dt-resources-intro">
        <div>
          <span>Categoria de Impulso</span>
          <p>O avanço vale para toda a reserva. Use um único dado de Impulso por teste.</p>
        </div>
        <div className="dt-steps">
          {categories.filter(item => item.next).map(item => (
            <div key={item.sides}><DiceStep sides={item.sides} next={item.next} />
              <span>{item.cost} PT</span><small>Total · {item.cumulative} PT</small>
            </div>
          ))}
        </div>
      </div>
      <div className="dt-resource-grid">
        {names.map(name => <SkillCard key={name} name={name} {...props}/>)}
      </div>
    </section>
  );
}
