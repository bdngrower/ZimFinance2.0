import { describe, expect, it } from 'vitest';
import { downloadUrl, formatFileSize, groupByMonth, parseHolerite } from './holerites';

const file = (path: string) => ({ path, size: 6000, createdAt: '2026-12-06T01:20:00Z' });

describe('parseHolerite', () => {
  it('lê mês, ano e tipo do caminho', () => {
    const h = parseHolerite(file('2025-02/recibo-adiantamento-02-2025.pdf'));
    expect([h.year, h.month, h.kind, h.fileName]).toEqual([2025, 2, 'Adiantamento', 'recibo-adiantamento-02-2025.pdf']);
  });
  it('aceita arquivo repetido com sufixo', () => {
    expect(parseHolerite(file('2026-09/recibo-pagamento-09-2026-2.pdf')).kind).toBe('Pagamento');
  });
  it('reconhece 13º em parcelas', () => {
    expect(parseHolerite(file('2025-11/recibo-13o-1a-parcela-11-2025.pdf')).kind).toBe('13º · 1ª parcela');
  });
  it('tipo desconhecido vira texto legível', () => {
    expect(parseHolerite(file('2026-01/recibo-abono-salarial-01-2026.pdf')).kind).toBe('Abono salarial');
  });
  it('sem pasta usa a data do nome', () => {
    const h = parseHolerite(file('recibo-pagamento-03-2024.pdf'));
    expect([h.year, h.month]).toEqual([2024, 3]);
  });
});

describe('groupByMonth', () => {
  it('ordena meses do mais recente e põe pagamento primeiro', () => {
    const groups = groupByMonth([
      ' 2025-11/recibo-complementar-11-2025.pdf',
      '2024-10/recibo-pagamento-10-2024.pdf',
      '2025-11/recibo-adiantamento-11-2025.pdf',
      '2025-11/recibo-pagamento-11-2025.pdf',
    ].map(p => parseHolerite(file(p.trim()))));
    expect(groups.map(g => g.key)).toEqual(['2025-11', '2024-10']);
    expect(groups[0].files.map(f => f.kind)).toEqual(['Pagamento', 'Adiantamento', 'Complementar']);
  });
});

describe('formatFileSize', () => {
  it.each([[500, '500 B'], [6847, '7 KB'], [2_500_000, '2,4 MB']])('%i bytes → %s', (b, s) => expect(formatFileSize(b)).toBe(s));
});

describe('downloadUrl', () => {
  it('acrescenta o parâmetro de download', () => {
    expect(downloadUrl('https://x.supabase.co/storage/v1/object/sign/holerites/a.pdf?token=abc', 'a b.pdf'))
      .toBe('https://x.supabase.co/storage/v1/object/sign/holerites/a.pdf?token=abc&download=a%20b.pdf');
  });
});
