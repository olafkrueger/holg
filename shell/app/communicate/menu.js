// Pure helpers for the Mitteilen menu tree (menu.json). No DOM access, so they can be tested.
export const MAX_DEPTH = 3;
export const MAX_CHOICES = 9; // per screen, including the "something else" tile
export const MAX_QUICK = 6;
const LANGUAGES = ['de', 'en'];
const TONES = ['yes', 'no', 'urgent'];

// Returns the chain of nodes for a path like ['food', 'hot'], or null when the path does not exist.
export function resolve(menu, path) {
  const chain = [];
  let items = menu.items;
  for (const id of path) {
    const node = items?.find(item => item.id === id);
    if (!node) return null;
    chain.push(node);
    items = node.items;
  }
  return chain;
}

export function parsePath(hash) {
  return hash.replace(/^#/, '').split('/').filter(Boolean).map(part => decodeURIComponent(part));
}

export function formatPath(path) {
  return path.length ? `#${path.map(encodeURIComponent).join('/')}` : '';
}

// Returns a list of problems; an empty list means the menu can be shown.
export function validate(menu) {
  const problems = [];
  const text = (value, where) => {
    if (!value || typeof value !== 'object') { problems.push(`${where} must have de and en text`); return; }
    for (const language of LANGUAGES) {
      if (typeof value[language] !== 'string' || !value[language].trim()) problems.push(`${where} is missing ${language} text`);
    }
  };
  const node = (item, where) => {
    if (!item || typeof item !== 'object') { problems.push(`${where} must be an object`); return; }
    if (typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) problems.push(`${where} needs an id of a–z, 0–9 and -`);
    if (typeof item.icon !== 'string' || !item.icon.trim()) problems.push(`${where} needs an icon`);
    if (item.tone !== undefined && !TONES.includes(item.tone)) problems.push(`${where} has an unknown tone`);
    text(item.label, `${where} label`);
    text(item.say, `${where} say`);
    if (item.other !== undefined) text(item.other, `${where} other`);
  };
  const level = (items, where, depth) => {
    if (!Array.isArray(items) || !items.length) { problems.push(`${where} must list items`); return; }
    if (depth > MAX_DEPTH) problems.push(`${where} is deeper than ${MAX_DEPTH} levels`);
    if (items.length > MAX_CHOICES - (depth > 1 ? 1 : 0)) problems.push(`${where} has too many items for one screen`);
    const ids = new Set();
    items.forEach((item, index) => {
      const at = `${where} › ${item?.id ?? index}`;
      node(item, at);
      if (ids.has(item?.id)) problems.push(`${at} is a duplicate id`);
      ids.add(item?.id);
      if (item?.items !== undefined) level(item.items, at, depth + 1);
    });
  };
  if (!menu || typeof menu !== 'object') return ['menu must be an object'];
  if (!Array.isArray(menu.quick) || !menu.quick.length || menu.quick.length > MAX_QUICK) problems.push(`quick must list 1–${MAX_QUICK} items`);
  else menu.quick.forEach((item, index) => { node(item, `quick › ${item?.id ?? index}`); if (item?.items) problems.push(`quick › ${item.id} cannot have items`); });
  level(menu.items, 'menu', 1);
  return problems;
}
