export type * from './types.ts';

import { EN_DICT } from './en.ts';
import type { DialogueKey, DialogueLine, I18nDict, Lang } from './types.ts';
import { ZH_DICT } from './zh.ts';

const DICTS: Record<Lang, I18nDict> = {
  zh: ZH_DICT,
  en: EN_DICT,
};

/** Return the complete i18n dictionary for the requested language. */
export function getDict(lang: Lang): I18nDict {
  return DICTS[lang];
}

/** Return a single localized dialogue line by key and language. */
export function getDialogue(lang: Lang, key: DialogueKey): DialogueLine {
  return DICTS[lang].dialogues[key];
}
