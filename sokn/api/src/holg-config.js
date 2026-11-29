import fs from 'node:fs';

// Must match THEMES in sokn/app/css/theme.js.
export const THEMES = ['sand','nacht','wald','konfetti','kontrast'];

const defaults = {
  displayName: 'Holger',
  defaultLanguage: 'de',
  sections: {communicate:true, visits:true, speaking:true, practice:true, play:true, skills:true}
};

export function loadHolgConfig(filePath) {
  if (!filePath) return structuredClone(defaults);
  let value;
  try {
    value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read HOLG configuration at ${filePath}: ${error.message}`, {cause:error});
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !['displayName','defaultLanguage','sections','theme'].includes(key))) {
    throw new Error('Invalid HOLG configuration: expected displayName, defaultLanguage and sections');
  }
  if (typeof value.displayName !== 'string' || !value.displayName.trim() || value.displayName.trim().length > 80) {
    throw new Error('Invalid HOLG configuration: displayName must be 1–80 characters');
  }
  if (!['de','en'].includes(value.defaultLanguage)) {
    throw new Error('Invalid HOLG configuration: defaultLanguage must be de or en');
  }
  if (value.theme !== undefined && !THEMES.includes(value.theme)) {
    throw new Error(`Invalid HOLG configuration: theme must be one of ${THEMES.join(', ')}`);
  }
  // communicate and skills were added later, so configurations written before them stay valid and show them.
  const later = ['communicate','skills'];
  if (!value.sections || typeof value.sections !== 'object' || Array.isArray(value.sections) ||
      Object.keys(value.sections).some(key => !(key in defaults.sections)) ||
      Object.keys(defaults.sections).some(key => later.includes(key)
        ? !['boolean','undefined'].includes(typeof value.sections[key])
        : typeof value.sections[key] !== 'boolean')) {
    throw new Error('Invalid HOLG configuration: sections must contain visits, speaking, practice and play booleans, and may contain communicate and skills');
  }
  const sections = {communicate:value.sections.communicate ?? true, visits:value.sections.visits,
    speaking:value.sections.speaking, practice:value.sections.practice, play:value.sections.play,
    skills:value.sections.skills ?? true};
  const profile = {displayName:value.displayName.trim(),defaultLanguage:value.defaultLanguage,sections};
  if (value.theme) profile.theme = value.theme;
  return profile;
}
