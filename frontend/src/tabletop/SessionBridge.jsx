import { useLayoutEffect } from 'react';

// O painel usa o posicionamento nativo de cada palco. Nenhum segundo
// observador de campanha ou lista de fichas é necessário.
export default function SessionBridge({ session, characters, place, apply, shield, prepare }) {
  const { stage, setCharacters } = session;
  useLayoutEffect(() => {
    stage.current = { place, apply, shield, prepare };
    return () => { stage.current = null; };
  }, [stage, place, apply, shield, prepare]);
  useLayoutEffect(() => { if (characters) setCharacters(characters); }, [setCharacters, characters]);
  return null;
}
