import React, {useState} from 'react';
import ProtocolLogo from '../ui/ProtocolLogo';
import OppositionRoll, {OppositionResult} from '../espiral/OppositionRoll';
export default function DarknessShieldTools(){
 const [open,setOpen]=useState(false),[result,setResult]=useState(null),[settings,setSettings]=useState({});
 return <section className="shield-darkness-tools" aria-label="Protocolo Darkness"><header><span><ProtocolLogo/> / RESOLUÇÃO</span><h3>Sistema de Oposição</h3><p>Capacidade + Impulso contra Oposição + Tensão. Some os resultados de cada lado e compare.</p></header><button type="button" onClick={()=>setOpen(true)}>Preparar oposição</button>{result&&<OppositionResult result={result} rolling={false}/>}<p>Dois a quatro dados na resolução inicial. Domínio respeita o momento de cada modalidade; dano é uma resolução separada.</p>{open&&<OppositionRoll side="opposition" attributes={{pulso:1,razao:2,sentido:3,voz:4,d12:5}} label="Oposição · Mestre" settings={settings} onSettings={setSettings} onCancel={()=>setOpen(false)} onResolve={value=>{setResult(value);setOpen(false);}}/>}</section>;
}
