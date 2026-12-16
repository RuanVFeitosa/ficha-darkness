import React, { useState } from 'react';
import { RESOURCES, VERTENTES, integrityMax } from '../../data/espiral';
import { PRIDE_FLAGS, UNIVERSE_THEMES, sheetTheme } from '../../data/sheetThemes';
import { isProtocolSheet } from '../../data/protocoloDarkness';
import { CATALOGO_HABILIDADES, niveisHabilidade } from '../../data/habilidadesEspiral';
import { TRAUMA_REGIONS, TRAUMA_LIMIT } from '../../utils/integrityTraumas';
import SheetSkills, { Attributes, Counter, ResourceEditor } from './SheetSkills';
import '../../styles/SheetEditor.css';

const sections = {
  skills:'Perícias e Domínio', status:'Atributos e estado', profile:'Identidade e vertente',
  resources:'Graus de treinamento', health:'Traumas e condições', gear:'Inventário e equipamentos',
  abilities:'Habilidades', history:'História e notas', relations:'Relações', appearance:'Aparência',
};
const labels = {
  name:'Nome', player:'Jogador', age:'Idade', pronoun:'Pronome', occupation:'Ocupação',
  purpose:'Propósito', backgroundDescription:'Descrição', backgroundHistory:'História',
  backgroundConnections:'Conexões', notes:'Anotações', inventory:'Inventário em texto', abilities:'Habilidades em texto',
  note:'Notas', detail:'Descrição', region:'Região', severity:'Gravidade', bleeding:'Sangramento',
  quantity:'Quantidade', value:'Valor', ammo:'Munição', damage:'Dano', grade:'Grau', used:'Usada nesta missão',
  level:'Nível', category:'Categoria', action:'Ação', weaponGroup:'Grupo', condition:'Condição',
  resource:'Perícia', type:'Tipo', feeling:'Sentimento', impact:'Impacto', description:'Descrição',
};
const fields = {
  inventoryItems:['Itens',{name:'',quantity:1,detail:'',type:'item',category:'itens'}],
  weapons:['Armas',{name:'',damage:'',ammo:'',detail:'',category:'',weaponGroup:''}],
  protections:['Proteções',{name:'',region:'Torso',value:'0',detail:''}],
  injuries:['Lesões',{region:'Torso',severity:'Moderada',note:'',bleeding:false}],
  physicalConditions:['Condições físicas',{name:'',region:'Torso',note:''}],
  relationships:['Relações',{name:'',grade:1,used:false,feeling:''}],
  acquired:['Habilidades adquiridas',{name:'',level:1,category:'',action:'',detail:''}],
  abilityProgress:['Progressão de habilidades',{name:'',level:1,detail:''}],
};
const uid = () => window.crypto?.randomUUID?.() || 'mestre-'+Date.now()+'-'+Math.random();

function Field({field,value,change,title=labels[field] || field}) {
  if (typeof value==='boolean') return <label className="dse-check"><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/>{title}</label>;
  if (typeof value==='number') return <Counter label={title} value={value} min={['level','quantity'].includes(field)?1:0}
    max={['level','grade'].includes(field)?3:9999} onChange={change}/>;
  if (['region','severity'].includes(field)) {
    const values = field==='region' ? TRAUMA_REGIONS : ['Superficial','Moderada','Grave','Crítica','Catastrófica / Fatal'];
    return <label>{title}<select value={value} onChange={e=>change(e.target.value)}>
      {[...new Set([...values,value])].map(v=><option key={v}>{v}</option>)}
    </select></label>;
  }
  const long = ['purpose','notes','inventory','abilities','note','detail','description'].includes(field) || field.startsWith('background');
  const Control = long ? 'textarea' : 'input';
  return <label className={long ? 'dse-wide' : ''}>{title}<Control value={value ?? ''} onChange={e=>change(e.target.value)}/></label>;
}

function Records({field,sheet,update}) {
  const [title,defaults] = fields[field];
  const records = (field==='acquired' ? sheet.evolution?.abilities : sheet[field]) || [];
  function replace(next) {
    if (field==='acquired') return update({evolution:{...sheet.evolution,abilities:next}});
    if (field==='inventoryItems') {
      const old = new Set(records.map(item=>item.name?.trim().toLowerCase()));
      const lines = String(sheet.inventory || '').split('\n').filter(line=>line.trim() && !old.has(line.trim().toLowerCase()));
      update({inventoryItems:next,inventory:[...new Set([...lines,...next.map(item=>item.name?.trim()).filter(Boolean)])].join('\n')});
    } else update({[field]:next});
  }
  function add(data={}) {
    replace([...records,{...defaults,id:uid(),...data}]);
  }
  return <section className="dse-records">
    <div className="dse-row"><strong>{title} · {records.length}</strong>
      <button type="button" onClick={()=>add(field==='acquired'?{customized:true,levels:['','',''],hope:[0,0]}:{})}>+ Adicionar</button>
    </div>
    {field==='acquired' && <label>Conceder do catálogo
      <select value="" onChange={e=>{
        const {id,name,category} = CATALOGO_HABILIDADES[Number(e.target.value)];
        add({id:id || category+':'+name,name,category});
      }}>
        <option value="" disabled>Escolher habilidade</option>
        {CATALOGO_HABILIDADES.map((a,i)=><option key={i} value={i} disabled={records.some(r=>r.name===a.name)}>{a.name} · {a.category}</option>)}
      </select>
    </label>}
    {records.map((record,index)=>{
      const patch = data=>replace(records.map((item,i)=>i===index?{...item,...data}:item));
      return <details key={record.id || index}>
        <summary>{record.name || record.region || 'Registro '+(index+1)}{record.level && ' · Nível '+record.level}</summary>
        <div className="dse-grid">
          {Object.entries({...defaults,...record}).filter(([k,v])=>!['id','sourceId','customized','photo','image','icon'].includes(k) &&
            (k in defaults || k in labels) && ['number','string','boolean'].includes(typeof v)).map(([k,v])=>
            <Field key={k} field={k} value={v} change={value=>patch({[k]:value})}/>)}
          {field==='acquired' && [0,1,2].map(i=>{
            const levels = [...(niveisHabilidade(record) || ['','',''])];
            const hope = [...(record.hope || CATALOGO_HABILIDADES.find(a=>a.name===record.name)?.hope || [0,0])];
            return <React.Fragment key={i}>
              <Field field="detail" title={'Efeito do nível '+(i+1)} value={levels[i]} change={value=>{ levels[i]=value; patch({levels,customized:true}); }}/>
              {i<2 && <Counter label={i===0?'Esperança · falha':'Esperança · impasse'} value={hope[i]} onChange={value=>{ hope[i]=value; patch({hope}); }}/>}
            </React.Fragment>;
          })}
        </div>
        <button type="button" className="dse-remove" onClick={()=>replace(records.filter((_,i)=>i!==index))}>Remover registro</button>
      </details>;
    })}
  </section>;
}

function ImageField({title,value,change}) {
  const [error,setError]=useState(false);
  async function load(e) {
    const file=e.target.files[0];
    if (!file) return;
    try {
      const image=await createImageBitmap(file);
      const ratio=Math.min(1,1024/Math.max(image.width,image.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.width*ratio));
      canvas.height=Math.max(1,Math.round(image.height*ratio));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      image.close();
      change(canvas.toDataURL('image/webp',.85));
      setError(false);
    } catch { setError(true); }
  }
  return <div><label>{title}<input type="file" accept="image/*" onChange={load}/></label>
    {value && <button type="button" onClick={()=>change('')}>Remover {title.toLowerCase()}</button>}
    {error && <p role="alert">Não foi possível carregar a imagem.</p>}
  </div>;
}

export default function SheetEditor({ sheet, update, pending, cancel, submit, dirty, initialSkill }) {
  const [section,setSection] = useState('skills');
  const protocol = isProtocolSheet(sheet);
  const evolution = sheet.evolution || {};
  const pressure = sheet.oppositionPressure || {};
  const benefit = sheet.occupationBenefit || {};
  const messages = Array.isArray(sheet.esperancaMensagens) ? sheet.esperancaMensagens : [];
  const invalidMessages = messages.length>7 || messages.some(line=>line.length>120);
  const textFields = keys=>keys.map(key=><Field key={key} field={key} value={sheet[key]} change={value=>update({[key]:value})}/>);
  const lists = keys=>keys.map(field=><Records key={field} field={field} sheet={sheet} update={update}/>);
  const maxIntegrity = integrityMax(sheet.attributes.pulso);
  const vertenteLevel = evolution.vertente?.nome===sheet.vertente ? evolution.vertente.nivel : 1;
  return <div className="dse">
    <div className="dse-head"><strong>Editar ficha</strong>
      <select aria-label="Seção de edição" value={section} onChange={e=>setSection(e.target.value)}>
        {Object.entries(sections).map(([key,title])=><option key={key} value={key}>{title}</option>)}
      </select>
    </div>
    <fieldset key={section} disabled={pending} className="dsv-content">
      {section==='skills' && <SheetSkills initialSkill={initialSkill} sheet={sheet} update={update}/>}
      {section==='resources' && <ResourceEditor sheet={sheet} update={update}/>}
      {section==='profile' && <div className="dse-grid">
        {textFields(['name','player','occupation','pronoun','age'])}
        <label>Momento da ficha<select value={sheet.phase} onChange={e=>update({phase:e.target.value})}>
          <option value="creation">Criação</option><option value="campaign">Campanha / adaptação</option>
        </select></label>
        <label>Vertente<select value={sheet.vertente} onChange={e=>update({vertente:e.target.value,evolution:{...evolution,vertente:{nome:e.target.value,nivel:vertenteLevel}}})}>
          {Object.keys(VERTENTES).map(name=><option key={name}>{name}</option>)}
        </select></label>
        <Counter label="Nível da vertente" min={1} max={3} value={vertenteLevel} onChange={nivel=>update({evolution:{...evolution,vertente:{nome:sheet.vertente,nivel}}})}/>
        <Counter label="Pontos de evolução" value={evolution.points} onChange={points=>update({evolution:{...evolution,points}})}/>
        {protocol && <>
          <label>Benefício de ocupação<select value={benefit.type || ''} onChange={e=>update({occupationBenefit:{...benefit,type:e.target.value}})}>
            <option value="">Nenhum</option><option value="training">Treinamento</option><option value="bonus">Bônus</option>
          </select></label>
          <label>Perícia da ocupação<select value={benefit.resource || ''} onChange={e=>update({occupationBenefit:{...benefit,resource:e.target.value}})}>
            <option value="">Selecionar</option>{RESOURCES.map(name=><option key={name}>{name}</option>)}
          </select></label>
          <Field field="condition" value={benefit.condition} change={condition=>update({occupationBenefit:{...benefit,condition}})}/>
        </>}
      </div>}
      {section==='status' && <><h3>Atributos</h3><Attributes sheet={sheet} update={update}/><h3>Estado atual</h3><div className="dse-grid">
        {[['integrity','Integridade',maxIntegrity],['hope','Esperança',10],['sanity','Sanidade',sheet.sanityMax??10],['pressure','Dados de pressão',20],['failures','Falhas',3]].map(([key,title,max])=>
          <Counter key={key} label={title} title={title+' / '+max} max={max} value={sheet[key]} onChange={v=>update({[key]:v})}/>)}
        {protocol && <>
          <Counter label="Sanidade máxima" value={sheet.sanityMax} max={10} onChange={sanityMax=>update({sanityMax,sanity:Math.min(sheet.sanity,sanityMax)})}/>
          <Counter label="Rupturas acumuladas" value={pressure.accumulated} max={2} onChange={accumulated=>update({oppositionPressure:{...pressure,accumulated}})}/>
          <label>Intensidade da pressão<select value={pressure.intensity} onChange={e=>update({oppositionPressure:{...pressure,intensity:Number(e.target.value)}})}>
            {[0,4,6,8,10,12].map(n=><option key={n} value={n}>{n?'d'+n:'Sem pressão'}</option>)}
          </select></label>
        </>}
      </div></>}
      {section==='health' && <>
        {protocol && <div className="dse-grid">{TRAUMA_REGIONS.map(region=><Counter key={region} label={'Traumas · '+region} max={TRAUMA_LIMIT} value={sheet.traumas?.[region]} onChange={v=>update({traumas:{...sheet.traumas,[region]:v}})}/>)}</div>}
        {lists(protocol?['physicalConditions','injuries']:['injuries'])}
      </>}
      {section==='gear' && <>{lists(['inventoryItems','weapons','protections'])}{textFields(['inventory'])}</>}
      {section==='abilities' && <>{lists(['acquired','abilityProgress'])}{textFields(['abilities'])}</>}
      {section==='history' && <>
        {textFields(['purpose','backgroundDescription','backgroundHistory','backgroundConnections','notes'])}
        <label>Mensagens de Esperança · até 7 linhas de 120 caracteres
          <textarea value={messages.join('\n')} onChange={e=>update({esperancaMensagens:e.target.value ? e.target.value.split('\n'):[]})}/>
        </label>
      </>}
      {section==='relations' && <>
        <Counter label="Missão" min={1} value={sheet.relationshipMission || 1} onChange={relationshipMission=>update({relationshipMission})}/>
        {lists(['relationships'])}
        {sheet.relationshipBonus && <button type="button" onClick={()=>update({relationshipBonus:null})}>Limpar bônus pendente</button>}
      </>}
      {section==='appearance' && <div className="dse-grid">
        <ImageField title="Retrato" value={sheet.profileImage} change={profileImage=>update({profileImage})}/>
        <ImageField title="Token" value={sheet.tabletopTokenImage} change={tabletopTokenImage=>update({tabletopTokenImage})}/>
        <label>Retrato da ficha<select value={sheet.portraitSource || 'profile'} onChange={e=>update({portraitSource:e.target.value})}>
          <option value="profile">Foto de perfil</option><option value="body">Corpo inteiro</option>
        </select></label>
        <label>Tema<select value={sheet.themePreset || 'darkness'} onChange={e=>{
          const theme=sheetTheme(e.target.value,sheet.customPrideFlag);
          update({themePreset:theme.id,temaFicha:{...theme.palette}});
        }}>
          {UNIVERSE_THEMES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          {PRIDE_FLAGS.map(t=><option key={t.id} value={'pride-'+t.id}>{t.name}</option>)}
        </select></label>
        <Counter label="Posição do retrato" max={100} value={sheet.portraitFocus??76} onChange={portraitFocus=>update({portraitFocus})}/>
        <Counter label="Zoom do retrato" min={100} max={160} value={sheet.portraitZoom??120} onChange={portraitZoom=>update({portraitZoom})}/>
        {Object.entries(sheet.temaFicha).map(([key,value])=><label key={key}>Cor · {key}
          <input type="color" value={value} onChange={e=>update({temaFicha:{...sheet.temaFicha,[key]:e.target.value}})}/>
        </label>)}
      </div>}
    </fieldset>
    <footer>
      {!sheet.name?.trim() && <span>Informe o nome em Identidade.</span>}
      <button disabled={pending} onClick={cancel}>Cancelar</button>
      {invalidMessages && <span>Revise as mensagens em História e notas.</span>}
      <button className="dsv-gold" disabled={!dirty || !sheet.name?.trim() || invalidMessages || pending} onClick={submit}>{pending?'Salvando…':'Salvar alterações'}</button>
    </footer>
  </div>;
}


