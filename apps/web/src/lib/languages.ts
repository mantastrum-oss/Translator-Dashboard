import { NO_LANGUAGE } from '../types/metrics';

const languageNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' });
  } catch {
    return null;
  }
})();

/** "Lithuanian" for "lt"; the code itself if the browser doesn't know it. */
export function languageName(code: string): string {
  if (code === NO_LANGUAGE) return 'No language';
  try {
    return languageNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "LT", "ZH-TW"; "—" for users who never picked one. */
export function languageCode(code: string): string {
  return code === NO_LANGUAGE ? '—' : code.toUpperCase();
}
