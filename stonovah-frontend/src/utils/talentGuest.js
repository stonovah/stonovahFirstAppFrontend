// Guest shortlist reference (id + owner token). sessionStorage on purpose: it clears when the tab
// closes, and the token is never put in a URL. Decision pending: switch to localStorage if you want
// shortlists to survive browser restarts.
const KEY = 'stonovah.talent.shortlist';

export const getShortlistRef = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
};
export const saveShortlistRef = (ref) => {
  try { sessionStorage.setItem(KEY, JSON.stringify(ref)); } catch { /* storage blocked: shortlist lasts this page view only */ }
};
export const clearShortlistRef = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
};