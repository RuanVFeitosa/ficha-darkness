import { loadOrdemStorage, readOrdemSheets, writeOrdemSheets, STORAGE_KEY } from './ordemStorage';
import { readLocalCampaign, writeLocalCampaign } from './localCampaignStorage';

jest.mock('./localCampaignStorage', () => ({
  readLocalCampaign: jest.fn(), writeLocalCampaign: jest.fn(),
}));

test('cota cheia preserva os agentes anteriores até a confirmação do IndexedDB', async () => {
  const original = [{ id: 'antigo' }];
  const next = [...original, { id: 'novo' }];
  writeOrdemSheets(original);
  const storage = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Sem espaço', 'QuotaExceededError');
  });
  global.indexedDB = {};
  try {
    writeLocalCampaign.mockRejectedValueOnce(new Error('Transação cancelada'));
    await expect(writeOrdemSheets(next)).rejects.toThrow('Transação cancelada');
    expect(readOrdemSheets()).toEqual(original);
    writeLocalCampaign.mockImplementation(async key => localStorage.removeItem(key));
    await writeOrdemSheets(next);
    expect(writeLocalCampaign).toHaveBeenCalledWith(STORAGE_KEY, next);
    expect(readOrdemSheets()).toEqual(next);
    const edited = [...next, { id: 'salvo depois' }];
    await writeOrdemSheets(edited);
    expect(readOrdemSheets()).toEqual(edited);
    readLocalCampaign.mockResolvedValue(next);
    await loadOrdemStorage();
    expect(readOrdemSheets()).toEqual(next);
  } finally { storage.mockRestore(); delete global.indexedDB; }
});
