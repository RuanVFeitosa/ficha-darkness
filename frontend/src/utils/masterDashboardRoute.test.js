import { masterDashboardSearch } from './masterDashboardRoute';
test('converts owner bookmarks and preserves the selected system and tab', () => {
  const params = new URLSearchParams(masterDashboardSearch('?master=1&sistema=ordem&aba=master'));
  expect(params.get('master')).toBeNull();
  expect(params.get('mestre')).toBe('1');
  expect(params.get('sistema')).toBe('ordem');
  expect(params.get('aba')).toBe('master');
});
test('keeps other routes unchanged', () => {
  expect(masterDashboardSearch('?mestre=1')).toBe('?mestre=1');
  expect(masterDashboardSearch('?campanha=TEST12&papel=mestre')).toBe('?campanha=TEST12&papel=mestre');
});
