import React, { useRef, useState } from 'react';
import Icon from '@mdi/react';
import {
  mdiChevronDown, mdiChevronRight, mdiDeleteOutline, mdiFolderOutline, mdiImageOutline,
  mdiMagnify, mdiMapOutline, mdiMovieOutline, mdiPencilOutline, mdiPlay, mdiPlus,
} from '@mdi/js';
import { isSpecialSceneAvailable } from '../../utils/tabletopScene';
import { specialSceneMediaType } from '../../utils/specialSceneMedia';
import './OrdemScenes.css';

const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const types = {
  cena: ['Imagem', mdiImageOutline],
  mapa: ['Mapa', mdiMapOutline],
  especial: ['Especial', mdiMovieOutline],
};

function mediaFor(scene) {
  const images = scene.imagensCena || [];
  const maps = scene.mapasBatalha || [];
  const image = scene.imagem_url || scene.imagemUrl;
  const map = scene.mapa_url || scene.mapaUrl;
  const media = [
    ...(images.length ? images : image ? [{ url: image }] : []).map(item => ({ ...item, type: 'cena' })),
    ...(maps.length ? maps : map ? [{ url: map }] : []).map(item => ({ ...item, type: 'mapa' })),
  ];
  const special = scene.cenaEspecial || scene.cena_especial;
  if (isSpecialSceneAvailable(scene)) {
    media.push({ type: 'especial', nome: special.cutscene ? 'Cutscene' : 'Cena especial' });
  }
  return media;
}

function Preview({ item }) {
  const [failed, setFailed] = useState(null);
  if (!item?.url || failed === item.url || specialSceneMediaType({ url: item.url, fallback: item.tipoMidia }) === 'video') {
    return <Icon path={item?.url && !failed ? mdiMovieOutline : types[item?.type || 'cena'][1]} size={1.1} />;
  }
  return <img loading="lazy" src={item.url} alt="" onError={() => setFailed(item.url)} />;
}

export default function OrdemScenes({ groups, current, mode, mediaId, onPresent, onEdit, onRemove, busy }) {
  const panel = useRef(null);
  const [search, setSearch] = useState('');
  const [selectedId, select] = useState(null);
  const [closed, setClosed] = useState({});
  const scenes = groups.flatMap(([, items]) => items);
  const selected = scenes.find(item => item.id === selectedId) || current || scenes[0];
  const query = normalize(search.trim());
  const visible = groups.map(([folder, items]) => [folder, items.filter(item =>
    normalize(folder).includes(query) || normalize(item.nome).includes(query)
  )]).filter(([, items]) => items.length);
  const media = selected ? mediaFor(selected) : [];
  const live = Boolean(current && selected?.id === current.id);
  const active = live && (media.find(item => item.type === mode && item.id === mediaId)
    || media.find(item => item.type === mode));

  function present(scene, type, item) {
    select(null);
    onPresent(scene, type, item);
  }

  return <section className="or-scenes" aria-label="Cenas e mapas">
    <header>
      <h2>Cenas e mapas <small>{scenes.length}</small></h2>
      <label><Icon path={mdiMagnify} size={.85} />
        <input type="search" aria-label="Buscar cena ou pasta" placeholder="Buscar cena ou pasta"
          value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <button className="ors-new" onClick={() => onEdit()}><Icon path={mdiPlus} size={.85} />Nova cena</button>
    </header>
    <div className="ors-library">
      {!visible.length && <p>{query ? 'Nenhuma cena ou pasta encontrada.' : 'Crie uma cena para adicionar imagens e mapas à operação.'}</p>}
      {visible.map(([folder, items]) => {
        const collapsed = !query && closed[folder] === true;
        return <section key={folder}>
          <button className="ors-folder" aria-expanded={!collapsed} disabled={Boolean(query)}
            onClick={() => setClosed(values => ({ ...values, [folder]: !collapsed }))}>
            <Icon path={collapsed ? mdiChevronRight : mdiChevronDown} size={.75} />
            <Icon path={mdiFolderOutline} size={.8} />{folder}<small>{items.length}</small>
          </button>
          {!collapsed && <div className="ors-grid">{items.map(scene => {
            const options = mediaFor(scene);
            const special = options.some(item => item.type === 'especial');
            const cutscene = special && (scene.cenaEspecial || scene.cena_especial)?.cutscene;
            const hasMap = options.some(item => item.type === 'mapa');
            const isLive = current?.id === scene.id;
            return <article key={scene.id} aria-label={scene.nome} data-selected={selected?.id === scene.id}>
              <button className="ors-preview" aria-label={'Ver mídias de ' + scene.nome}
                aria-pressed={selected?.id === scene.id} onClick={() => {
                  select(scene.id);
                  if (panel.current) {
                    panel.current.scrollLeft = 0;
                    panel.current.scrollIntoView?.({ block: 'nearest' });
                  }
                }}>
                <Preview item={options[0]} />
                {isLive && <b>No ar</b>}
                <span><strong title={scene.nome}>{scene.nome}</strong>
                  {scene.visualizarTodos === false && <small>Acesso restrito · {scene.jogadoresVisiveis?.length || 0} {scene.jogadoresVisiveis?.length === 1 ? 'jogador' : 'jogadores'}</small>}
                </span>
              </button>
              <footer>
                <button disabled={busy} onClick={() => present(scene, cutscene ? 'especial' : 'cena')}>
                  <Icon path={mdiPlay} size={.8} />{cutscene ? 'Cutscene' : 'Exibir cena'}
                </button>
                {hasMap && <button disabled={busy} onClick={() => present(scene, 'mapa')}><Icon path={mdiMapOutline} size={.8} />Mapa</button>}
                {special && !cutscene && <button disabled={busy} title="Exibir cena especial" aria-label="Exibir cena especial"
                  onClick={() => present(scene, 'especial')}><Icon path={mdiMovieOutline} size={.8} /></button>}
                <button title="Editar" aria-label={'Editar ' + scene.nome} onClick={() => onEdit(scene)}><Icon path={mdiPencilOutline} size={.8} /></button>
                <button title="Excluir" aria-label={'Excluir ' + scene.nome} onClick={() => onRemove(scene)}><Icon path={mdiDeleteOutline} size={.8} /></button>
              </footer>
            </article>;
          })}</div>}
        </section>;
      })}
    </div>
    {selected && <aside ref={panel} className="ors-media" aria-label="Mídias da cena">
      <header>
        <div><small>{live ? 'No ar' : 'Prévia do mestre'}</small><h3>{selected.nome}</h3></div>
        {!live && current && <button onClick={() => select(null)}>Voltar à ativa</button>}
      </header>
      {!media.length && <p>Edite a cena para adicionar mídias.</p>}
      {media.map((item, index) => <button key={item.type + '-' + (item.id ?? index)}
        aria-pressed={active === item} disabled={busy} onClick={() => present(selected, item.type, item)}>
        <i><Preview item={item} /></i>
        <span><small>{types[item.type][0]}</small><strong title={item.nome}>{item.nome || types[item.type][0]}</strong></span>
        {active === item ? <b>No ar</b> : <Icon path={mdiPlay} size={.85} />}
      </button>)}
    </aside>}
  </section>;
}
