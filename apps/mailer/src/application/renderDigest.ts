import {
  type AnalyzedOffer,
  APPLICATION_ZONE,
  type OffersAnalyzedEventDetail,
} from '@offers-api/contracts';
import { DateTime } from 'luxon';

import { escapeHtml } from './escapeHtml';
import type { Digest } from './ports';

const VERDICT_LABEL = { apply: 'Aplicar', skip: 'No aplicar' } as const;

// Solo http/https: cualquier otro esquema (javascript:, data:...) se muestra como texto.
const safeUrl = (link: string): string | undefined => {
  try {
    const url = new URL(link);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
};

const section = (label: string, items: string[]): string =>
  items.length
    ? `<p style="margin:8px 0 2px;font-weight:bold">${label}</p><ul style="margin:0 0 8px;padding-left:20px">${items
        .map((i) => `<li>${escapeHtml(i)}</li>`)
        .join('')}</ul>`
    : '';

const card = (item: AnalyzedOffer): string => {
  const { analysis, offer } = item;
  const href = safeUrl(offer.link);
  const title = href
    ? `<a href="${escapeHtml(href)}" style="color:#1d4ed8">${escapeHtml(offer.title)}</a>`
    : escapeHtml(offer.title);
  return `<div style="border:1px solid #e4e4e7;border-radius:8px;padding:16px;margin-bottom:12px;background:#ffffff">
<h2 style="margin:0 0 4px;font-size:16px">${title}</h2>
<p style="margin:0 0 8px;color:#52525b">${escapeHtml(offer.employer.name)} · ${escapeHtml(offer.location)}</p>
<p style="margin:0 0 8px"><span style="background:#dbeafe;color:#1e3a8a;border-radius:4px;padding:2px 8px;font-weight:bold">Score ${analysis.score}</span> <span style="color:#3f3f46">${VERDICT_LABEL[analysis.verdict]}</span></p>
${section('Motivos', analysis.reasons)}${section('Skills faltantes', analysis.missingSkills)}${section('Alertas', analysis.redFlags)}
</div>`;
};

const textCard = (item: AnalyzedOffer): string => {
  const { analysis, offer } = item;
  const href = safeUrl(offer.link);
  const lines = [
    `- ${offer.title} (score ${analysis.score}, ${VERDICT_LABEL[analysis.verdict]})`,
    `  ${offer.employer.name} · ${offer.location}`,
  ];
  if (href) lines.push(`  ${href}`);
  for (const [label, items] of [
    ['Motivos', analysis.reasons],
    ['Skills faltantes', analysis.missingSkills],
    ['Alertas', analysis.redFlags],
  ] as const) {
    if (items.length)
      lines.push(`  ${label}:`, ...items.map((i) => `    * ${i}`));
  }
  return lines.join('\n');
};

// Pura: no toca AWS ni el reloj; `now` define la fecha del asunto en America/Lima.
export function renderDigest(
  items: OffersAnalyzedEventDetail,
  now: number = Date.now(),
): Digest {
  const sorted = [...items].sort((a, b) => b.analysis.score - a.analysis.score);
  const date = DateTime.fromMillis(now, { zone: APPLICATION_ZONE }).toFormat(
    'yyyy-LL-dd',
  );
  const count = sorted.length;
  const noun = count === 1 ? 'coincidencia' : 'coincidencias';
  const subject = `Ofertas para ti: ${count} ${noun} (${date})`;

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:16px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(subject)}</h1>
${sorted.map(card).join('\n')}
</body></html>`;

  const text = [subject, '', ...sorted.map(textCard)].join('\n\n');

  return { subject, html, text };
}
