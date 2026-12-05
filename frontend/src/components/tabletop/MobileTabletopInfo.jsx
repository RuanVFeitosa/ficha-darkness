import React,{useEffect,useState} from 'react';
import '../../styles/MobileTabletopInfo.css';

export default function MobileTabletopInfo({scene,character,master,tactical,staticScene,movementMode,speed,notice}) {
 const [help,setHelp]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!notice){setMessage('');return;}
  const text=notice.replace(/Clique/g,'Toque').replace(/clique/g,'toque').replace(/Use WASD para navegar pela cena\./g,'Use o controle de movimento para navegar.');
  setMessage(text);
  const timer=setTimeout(()=>setMessage(''),/não|erro|falha/i.test(text)?9000:5000);
  return()=>clearTimeout(timer);
 },[notice]);
 const movement=staticScene?'Acompanhe a cena apresentada pelo mestre.':tactical?'Arraste seu token para movê-lo no mapa.':master?'Use o controle de movimento para navegar com a câmera.':movementMode==='click'?'Toque no chão para caminhar até o destino.':'Use o controle de movimento no canto inferior para andar.';
 return <aside className="tt3-mobile-info" aria-label="Informações da mesa">
  <div className="tt3-mobile-info-heading"><div><strong>{scene || 'Carregando cena…'}</strong><span>{master?'Mestre':character || 'Aguardando seu personagem'} · {staticScene?'Apresentação':tactical?'Mapa 2D':'Cena 3D'}{!master && !staticScene && !tactical?` · ${speed}×`:''}</span></div><button type="button" aria-label={help?'Fechar ajuda de toque':'Ajuda de toque'} aria-expanded={help} onClick={()=>setHelp(value=>!value)}>{help?'×':'?'}</button></div>
  {help && <section className="tt3-mobile-touch-help" aria-label="Como jogar no celular"><h2>Controles de toque</h2><p>{movement}</p>{!staticScene && <><p><b>{tactical?'Navegar:':'Olhar:'}</b> {tactical?'arraste o fundo do mapa.':'arraste a cena com um dedo.'}</p><p><b>Zoom:</b> aproxime ou afaste dois dedos.</p></>}<p><b>Ferramentas:</b> abra ☰ para acessar {master?'o escudo e os ajustes da mesa':'a ficha, os dados e os ajustes de visão'}.</p>{!master && <p><b>Interagir:</b> toque no botão que aparece perto de portas e pistas.</p>}</section>}
  {message && <div className="tt3-mobile-info-message" role="status">{message}</div>}
 </aside>;
}
