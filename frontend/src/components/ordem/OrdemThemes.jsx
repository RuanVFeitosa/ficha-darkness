import React, { useState } from 'react';
import { PRIDE_FLAGS, prideThemeColors } from '../../data/sheetThemes';
import { PrideFlag } from '../espiral/SheetThemeGallery';
import ElementSymbol from './ElementSymbol';
import { elementBackdrop } from './elementBackdrops';

const customFlag = PRIDE_FLAGS.find(flag => flag.id === 'custom');
const elementThemes = [
  { key: 'sangue', name: 'Sangue', accent: '#ff8b98', outline: '#84333e', surface: '#1a090d' },
  { key: 'morte', name: 'Morte', accent: '#dedbda', outline: '#66616a', surface: '#151317' },
  { key: 'conhecimento', name: 'Conhecimento', accent: '#efd284', outline: '#80622d', surface: '#191206' },
  { key: 'energia', name: 'Energia', accent: '#d7a1ff', outline: '#745095', surface: '#170c23' },
  { key: 'medo', name: 'Medo', accent: '#e3f3ff', outline: '#6a808f', surface: '#0c171e' },
];

const elementThemeId = key => `elemento-${key}`;
const elementTexture = key => `url("/ordem-texturas/${key}.jpg")`;
const tenebrisThemes = [{
  id: 'tenebris-intencao',
  key: 'intencao',
  name: 'Intenção',
  accent: '#ff647e',
  outline: '#b92a45',
  surface: '#230409',
  texture: `radial-gradient(ellipse at 90% 25%, #e000304f, transparent 55%), ${elementTexture('sangue')}`,
  portrait: '/ordem-elementos/intencao-outro-lado.webp',
  workspace: '/ordem-elementos/intencao-outro-lado.webp',
}];
const findArtworkTheme = theme => tenebrisThemes.find(item => item.id === theme?.id)
  ?? elementThemes.find(item => elementThemeId(item.key) === theme?.id);
const findFlag = theme => PRIDE_FLAGS.find(item => item.id === theme?.id);

function ThemeSigil({ artwork, image = artwork.portrait }) {
  if (!image) return <ElementSymbol element={artwork.key} />;
  return <span className="os-element-symbol os-tenebris-symbol" style={{
    '--os-element-image': `url("${image}")`,
    '--os-element-color': artwork.accent,
  }} />;
}

function customColors(theme) {
  return customFlag.colors.map((fallback, index) => {
    const color = theme?.colors?.[index];
    return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
  });
}

export function ordemThemeStyle(theme) {
  const element = findArtworkTheme(theme);
  if (element) return {
    '--os-theme-accent': element.accent,
    '--os-theme-outline': element.outline,
    '--os-theme-backdrop': `linear-gradient(#0008, #000b), ${element.texture ?? elementBackdrop(element.key)}`,
    '--os-theme-header': `linear-gradient(90deg, #000 15%, ${element.surface}cf 65%, #0009), ${element.texture ?? elementBackdrop(element.key)}`,
  };
  const flag = findFlag(theme);
  if (!flag) return undefined;
  const { palette, stripes } = prideThemeColors(flag, customColors(theme));
  return {
    '--os-theme-stripes': stripes,
    '--os-theme-accent': palette.primaria,
    '--os-theme-outline': palette.borda,
    '--os-theme-surface': palette.secundaria,
    '--os-theme-page': palette.fundo,
  };
}

export function OrdemPortraitTheme({ theme }) {
  const element = findArtworkTheme(theme);
  const flag = findFlag(theme);
  return <>
    {element && <div className={`os-portrait-sigil${element.portrait ? ' os-portrait-sigil-replacement' : ''}`} aria-hidden="true">
      <ThemeSigil artwork={element} />
    </div>}
    {flag && <div className="os-seal-theme" aria-hidden="true">
      <PrideFlag flag={flag} customColors={customColors(theme)} />
    </div>}
    {!element?.portrait && <img className="os-seal-art" src="/ordem-simbolo-retrato.png" alt="" />}
  </>;
}

export function OrdemWorkspaceSigil({ theme }) {
  const element = findArtworkTheme(theme);
  if (!element) return null;
  return <div className="os-workspace-sigil" aria-hidden="true">
    <ThemeSigil artwork={element} image={element.workspace} />
  </div>;
}

export default function OrdemThemes({ theme, onChange }) {
  const colors = customColors(theme);
  const [category, setCategory] = useState(() => {
    if (tenebrisThemes.some(item => item.id === theme?.id)) return 'tenebris';
    return findFlag(theme) ? 'pride' : 'elements';
  });
  const activeName = findArtworkTheme(theme)?.name ?? findFlag(theme)?.name ?? 'Padrão';
  const artworkThemes = category === 'tenebris' ? tenebrisThemes : elementThemes;
  return <section className="os-theme-settings" aria-labelledby="os-theme-heading">
    <div className="os-work-heading">
      <h2 id="os-theme-heading">Personalização</h2>
      <button type="button" disabled={!theme?.id} onClick={() => onChange({ ...theme, id: null })}>Restaurar padrão</button>
    </div>
    <div className="os-theme-gallery">
    <div className="os-work-heading"><h3>Temas da ficha</h3><small>Tema atual: {activeName}</small></div>
    <div className="os-nav os-theme-tabs" role="group" aria-label="Categorias de temas">
      <button type="button" aria-pressed={category === 'elements'} onClick={() => setCategory('elements')}>Elementos de Ordem Paranormal</button>
      <button type="button" aria-pressed={category === 'tenebris'} onClick={() => setCategory('tenebris')}>Sinos de Tenebris</button>
      <button type="button" aria-pressed={category === 'pride'} onClick={() => setCategory('pride')}>Temas LGBTQIA+</button>
    </div>
    {category !== 'pride' ? <div className="os-theme-options os-element-theme-options">
      {artworkThemes.map(element => {
        const id = element.id ?? elementThemeId(element.key);
        return <button type="button" key={id} aria-label={element.name} aria-pressed={theme?.id === id}
          style={{ '--os-element-preview': element.texture ?? elementBackdrop(element.key), '--os-element-accent': element.accent }}
          onClick={() => onChange({ ...theme, id })}>
          <div className="os-theme-element-art"><ThemeSigil artwork={element} /></div><span>{element.name}</span>
        </button>;
      })}
    </div> : <div className="os-theme-options">
      {PRIDE_FLAGS.map(flag => <button type="button" key={flag.id}
        aria-label={flag.name} aria-pressed={theme?.id === flag.id} onClick={() => onChange({ ...theme, id: flag.id })}>
        <PrideFlag flag={flag} customColors={colors} /><span>{flag.name}</span>
      </button>)}
    </div>}
    </div>
    <div className="os-custom-theme">
      <div className="os-work-heading">
        <h3>Tema customizável</h3>
        <button type="button" aria-pressed={theme?.id === 'custom'} onClick={() => onChange({ id: 'custom', colors })}>
          Usar tema customizável
        </button>
      </div>
      <div className="os-theme-colors">
        {colors.map((color, index) => <label key={index}>Faixa {index + 1}
          <input type="color" value={color} onChange={event => {
            const next = colors.slice();
            next[index] = event.target.value;
            onChange({ id: 'custom', colors: next });
          }} />
        </label>)}
      </div>
    </div>
  </section>;
}
