// Uma sessão por cliente. Apenas a autoridade confirma trocas e movimentos.
// O transporte fornece snapshots autorizados e notificações sem recursos.
export function createSession(campaignId, transport, onChange, onError) {
  let current = null;
  let stop = null;
  let epoch = 0;
  let loading = null;
  let requestedRevision = -1;

  function apply(snapshot) {
    if (snapshot.campaignId !== campaignId || !Number.isSafeInteger(snapshot.revision) ||
        !Number.isSafeInteger(snapshot.generation) || !Array.isArray(snapshot.instances)) {
      throw new Error('invalid-snapshot');
    }
    if (current && snapshot.revision <= current.revision) return;
    current = snapshot;
    onChange(snapshot);
  }

  function refresh() {
    if (!stop) return Promise.reject(new Error('disconnected'));
    if (loading) return loading;
    const started = epoch;
    loading = (async () => {
      // Notificações que chegam durante uma leitura não devem ser perdidas.
      do {
        const target = requestedRevision;
        const snapshot = await transport.read();
        if (started !== epoch) return;
        if (!Number.isSafeInteger(snapshot?.revision) || snapshot.revision < target) throw new Error('stale-snapshot');
        if (snapshot.revision >= requestedRevision) apply(snapshot);
      } while (started === epoch && (!current || current.revision < requestedRevision));
    })().finally(() => {
      if (started === epoch) loading = null;
    });
    return loading;
  }

  function receive(event) {
    if (!stop || event.campaignId !== campaignId || !Number.isSafeInteger(event.revision)) return;
    if (current && event.revision <= current.revision) return;
    requestedRevision = Math.max(requestedRevision, event.revision);
    // Uma notificação perdida ou uma nova geração exige snapshot completo.
    if (current && !loading && event.type === 'move' &&
        event.revision === current.revision + 1 && event.generation === current.generation &&
        event.mapKey === current.mapKey && current.instances.some(t => t.key === event.instanceKey) &&
        [event.position?.x, event.position?.y, event.position?.z].every(Number.isFinite)) {
      apply({
        ...current, revision: event.revision,
        instances: current.instances.map(t => t.key === event.instanceKey ? { ...t, position: event.position } : t),
      });
      return;
    }
    return refresh();
  }

  async function send(command) {
    if (!stop || !current || loading || current.revision < requestedRevision) throw new Error('not-ready');
    const started = epoch;
    const { revision, generation, mapKey } = current;
    const receipt = await transport.send({ ...command, campaignId, revision, generation, mapKey });
    if (started === epoch) await receive(receipt);
    return receipt;
  }

  return {
    connect() {
      if (!stop) {
        const started = epoch;
        stop = transport.subscribe(event => {
          if (started !== epoch) return;
          receive(event)?.catch(error => {
            if (started === epoch) onError?.(error);
          });
        });
      }
      return refresh();
    },
    disconnect() {
      epoch++;
      stop?.();
      stop = null;
      loading = null;
      current = null;
      requestedRevision = -1;
    },
    refresh,
    activate: target => send({ type: 'activate', target }),
    turn: (action, target) => send({ type: 'turn', action, target }),
    setInitiative: (target, value) => send({ type: 'initiative', target, value }),
    move: (instanceKey, position) => send({ type: 'move', instanceKey, position }),
  };
}
