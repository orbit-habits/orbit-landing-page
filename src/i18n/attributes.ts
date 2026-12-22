import { say, type TextKey } from "../scripts/text";

/** The accessible name of an element, in the language of the page. */
export const label = (key: TextKey) => ({ "aria-label": say(key), "data-label": key });

/** The placeholder of a field, in the language of the page. */
export const hint = (key: TextKey) => ({ placeholder: say(key), "data-hint": key });

/** The content of a meta element, in the language of the page. */
export const content = (key: TextKey) => ({ content: say(key), "data-content": key });
