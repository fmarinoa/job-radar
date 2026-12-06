import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AnalyzedOffer, Offer } from '@offers-api/contracts';

import { renderDigest } from '../../src/application/renderDigest';

const analysis = (
  id: string,
  score: number,
  overrides: Partial<Offer> = {},
): AnalyzedOffer => ({
  analysis: {
    score,
    verdict: 'apply',
    reasons: ['Buen match'],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id,
    title: `Oferta ${id}`,
    description: '',
    link: `https://jobs.test/${id}`,
    location: 'Lima',
    publishedDate: 1,
    publishedMonth: 202612,
    creationDate: 1,
    analyzed: true,
    employer: {
      name: 'Acme',
      linkProfile: 'https://jobs.test/acme',
    },
    ...overrides,
  },
});

// 2026-12-02T03:00Z = 2026-12-01 22:00 en Lima (UTC-5)
const NOW = Date.UTC(2026, 11, 2, 3, 0);

describe('renderDigest', () => {
  it('renderiza un OfferAnalysis del contrato sin errores', () => {
    const fixture: AnalyzedOffer = {
      analysis: {
        score: 85,
        verdict: 'apply',
        reasons: ['Stack match'],
        missingSkills: ['Kafka'],
        redFlags: [],
        hardFilterViolated: false,
      },
      offer: {
        id: 'c1',
        title: 'Backend Engineer',
        description: '',
        link: 'https://jobs.test/c1',
        location: 'Lima',
        publishedDate: NOW,
        publishedMonth: 202612,
        creationDate: NOW,
        analyzed: true,
        employer: {
          name: 'Acme',
          linkProfile: 'https://jobs.test/acme',
        },
      },
    };

    const { subject, html, text } = renderDigest([fixture], NOW);

    assert.equal(subject, 'Ofertas para ti: 1 coincidencia (2026-12-01)');
    assert.ok(html.includes('Backend Engineer'));
    assert.ok(text.includes('Kafka'));
  });

  it('ordena por score descendente', () => {
    const { html, text } = renderDigest(
      [analysis('low', 60), analysis('high', 95), analysis('mid', 80)],
      NOW,
    );

    const order = ['high', 'mid', 'low'].map((id) =>
      html.indexOf(`Oferta ${id}`),
    );
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
    );
    assert.ok(text.indexOf('Oferta high') < text.indexOf('Oferta low'));
  });

  it('usa la fecha de Lima en el asunto', () => {
    const { subject } = renderDigest(
      [analysis('a', 90), analysis('b', 80)],
      NOW,
    );

    assert.equal(subject, 'Ofertas para ti: 2 coincidencias (2026-12-01)');
  });

  it('usa el singular cuando hay una sola coincidencia', () => {
    const { subject } = renderDigest([analysis('a', 90)], NOW);

    assert.equal(subject, 'Ofertas para ti: 1 coincidencia (2026-12-01)');
  });

  it('escapa <script> y comillas de titulo y motivos', () => {
    const { html } = renderDigest(
      [
        analysis('x', 90, {
          title: '<script>alert("x")</script>',
        }),
      ],
      NOW,
    );

    assert.ok(!html.includes('<script>'));
    assert.ok(
      html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'),
    );
  });

  it('escapa comillas en motivos', () => {
    const item = analysis('x', 90);
    item.analysis.reasons = ['dice "hola" & <b>'];

    const { html } = renderDigest([item], NOW);

    assert.ok(html.includes('dice &quot;hola&quot; &amp; &lt;b&gt;'));
  });

  it('renderiza el link como href solo si es http o https', () => {
    const ok = renderDigest([analysis('x', 90)], NOW);
    const bad = renderDigest(
      [analysis('y', 90, { link: 'javascript:alert(1)' })],
      NOW,
    );

    assert.ok(ok.html.includes('href="https://jobs.test/x"'));
    assert.ok(!bad.html.includes('href='));
    assert.ok(bad.html.includes('Oferta y'));
    assert.ok(!bad.html.includes('javascript:'));
  });

  it('omite secciones vacias y muestra el veredicto en espanol', () => {
    const { html } = renderDigest([analysis('x', 90, {})], NOW);

    assert.ok(html.includes('Aplicar'));
    assert.ok(html.includes('Motivos'));
    assert.ok(!html.includes('Skills faltantes'));
    assert.ok(!html.includes('Alertas'));
  });
});
