import fs from 'node:fs';

const defaults = {
  displayName: 'Holger',
  defaultLanguage: 'de',
  sections: {communicate:true, visits:true, speaking:true, practice:true, play:true}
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
      Object.keys(value).some(key => !['displayName','defaultLanguage','sections'].includes(key))) {
    throw new Error('Invalid HOLG configuration: expected displayName, defaultLanguage and sections');
  }
  if (typeof value.displayName !== 'string' || !value.displayName.trim() || value.displayName.trim().length > 80) {
    throw new Error('Invalid HOLG configuration: displayName must be 1–80 characters');
  }
  if (!['de','en'].includes(value.defaultLanguage)) {
    throw new Error('Invalid HOLG configuration: defaultLanguage must be de or en');
  }
  // communicate was added later, so configurations written before it stay valid and show it.
  if (!value.sections || typeof value.sections !== 'object' || Array.isArray(value.sections) ||
      Object.keys(value.sections).some(key => !(key in defaults.sections)) ||
      Object.keys(defaults.sections).some(key => key !== 'communicate' && typeof value.sections[key] !== 'boolean') ||
      !['boolean','undefined'].includes(typeof value.sections.communicate)) {
    throw new Error('Invalid HOLG configuration: sections must contain visits, speaking, practice and play booleans, and may contain communicate');
  }
  const sections = {communicate:value.sections.communicate ?? true, visits:value.sections.visits,
    speaking:value.sections.speaking, practice:value.sections.practice, play:value.sections.play};
  return {displayName:value.displayName.trim(),defaultLanguage:value.defaultLanguage,sections};
}
