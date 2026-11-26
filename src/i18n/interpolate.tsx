import { Fragment, type ReactNode } from 'react';

/**
 * Like `format()`, but values may be React nodes, so translators control word
 * order around inline markup: `interpolate('Then {total} for {seats}.', { total: <b>…</b>, seats })`.
 * Unknown placeholders are left as is.
 */
export function interpolate(template: string, vars: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/g).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{name !== undefined && name in vars ? vars[name] : part}</Fragment>;
  });
}
