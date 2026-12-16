import { createDemoRoom } from './core/demoRoom';

const STORE = 'sessions';
const NAME = 'darkness-unified-demo-v1';

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// A verificação da revisão e a gravação ocorrem na mesma transação entre abas.
async function transact(campaign, viewer, command) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, command ? 'readwrite' : 'readonly');
      const store = tx.objectStore(STORE);
      const request = store.get(campaign.id);
      let result;
      tx.onabort = () => reject(tx.error || new Error('aborted'));
      tx.oncomplete = () => resolve(result);
      request.onsuccess = () => {
        try {
          const room = createDemoRoom(campaign, request.result);
          const client = room.client(viewer);
          if (command) {
            result = client.send(command);
            store.put(room.checkpoint(), campaign.id);
          } else result = client.read();
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
    });
  } finally {
    db.close();
  }
}

export function localDemoTransport(campaign, viewer) {
  let channel;
  return {
    read: () => transact(campaign, viewer),
    async send(command) {
      const receipt = await transact(campaign, viewer, command);
      // Nenhum dado de token circula no canal compartilhado da origem.
      if (channel) channel.postMessage(receipt);
      else {
        try { localStorage.setItem(NAME, JSON.stringify(receipt)); } catch { /* recuperar no foco */ }
      }
      return receipt;
    },
    subscribe(receive) {
      const storage = event => {
        if (event.key !== NAME || !event.newValue) return;
        try { receive(JSON.parse(event.newValue)); } catch { /* ignorar sinal inválido */ }
      };
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(NAME);
        channel.onmessage = event => receive(event.data);
      } else window.addEventListener('storage', storage);
      return () => {
        channel?.close();
        channel = null;
        window.removeEventListener('storage', storage);
      };
    },
  };
}
