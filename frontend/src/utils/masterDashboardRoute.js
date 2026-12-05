// Old owner bookmarks enter the standard dashboard, preserving system and tab.
export function masterDashboardSearch(search) {
  const params = new URLSearchParams(search);
  if (params.get('master') !== '1') return search;
  params.delete('master');
  params.set('mestre', '1');
  return `?${params.toString()}`;
}
