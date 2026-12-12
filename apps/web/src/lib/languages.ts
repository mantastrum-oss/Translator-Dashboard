import { NO_LANGUAGE } from '../types/metrics';

const languageNames = (() => {
  try {
    return new Intl.DisplayNames(['lt'], { type: 'language' });
  } catch {
    return null;
  }
})();

/** "lietuvių" for "lt" (lower case, as inside a sentence); the code itself if the browser doesn't know it. */
export function languageName(code: string): string {
  if (code === NO_LANGUAGE) return 'be kalbos';
  try {
    return languageNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "lietuvių" → "Lietuvių", for a name standing on its own. */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('lt') + text.slice(1);
}

/** "LT", "ZH-TW"; "—" for users who never picked one. */
export function languageCode(code: string): string {
  return code === NO_LANGUAGE ? '—' : code.toUpperCase();
}
