import { useCallback, useLayoutEffect, useRef, useState } from 'react';

// Cada palco legado ainda pode funcionar de forma independente. Na mesa
// unificada, respostas de um palco desmontado não podem reabrir a cena anterior.
export default function useCampaignState(session) {
  const [local, setLocal] = useState(null);
  const mounted = useRef(false);
  const update = session?.update || setLocal;
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const set = useCallback(change => {
    if (mounted.current) update(change);
  }, [update]);
  return session ? [session.campaign, set] : [local, setLocal];
}
