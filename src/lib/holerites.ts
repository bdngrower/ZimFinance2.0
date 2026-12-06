// Holerites ficam no bucket "holerites" como AAAA-MM/recibo-<tipo>-MM-AAAA[-n].pdf.

export const HOLERITES_BUCKET = 'holerites';

export interface HoleriteFile {
  path: string;
  size: number;
  createdAt: string;
}

export interface Holerite extends HoleriteFile {
  fileName: string;
  year: number;
  month: number; // 1-12
  kind: string;
}

const KIND_LABELS: Record<string, string> = {
  pagamento: 'Pagamento',
  adiantamento: 'Adiantamento',
  complementar: 'Complementar',
  ferias: 'Férias',
  '13o': '13º salário',
  '13o-1a-parcela': '13º · 1ª parcela',
  '13o-2a-parcela': '13º · 2ª parcela',
  plr: 'PLR',
};

export function kindLabel(slug: string): string {
  if (KIND_LABELS[slug]) return KIND_LABELS[slug];
  const text = slug.replace(/-/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Holerite';
}

export function parseHolerite(file: HoleriteFile): Holerite {
  const fileName = file.path.split('/').pop() ?? file.path;
  const folder = file.path.match(/^(\d{4})-(\d{2})\//);
  const inName = fileName.match(/-(\d{2})-(\d{4})(?:-\d+)?\.pdf$/i);
  const year = Number(folder?.[1] ?? inName?.[2] ?? 0);
  const month = Number(folder?.[2] ?? inName?.[1] ?? 0);
  const slug = fileName
    .replace(/\.pdf$/i, '')
    .replace(/^recibo-/i, '')
    .replace(/-\d{2}-\d{4}(?:-\d+)?$/, '')
    .toLowerCase();
  return { ...file, fileName, year, month, kind: kindLabel(slug) };
}

export interface HoleriteMonthGroup {
  key: string; // AAAA-MM
  year: number;
  month: number;
  files: Holerite[];
}

/** Agrupa por mês, do mais recente para o mais antigo; dentro do mês, pagamento primeiro. */
export function groupByMonth(files: Holerite[]): HoleriteMonthGroup[] {
  const groups = new Map<string, HoleriteMonthGroup>();
  for (const file of files) {
    const key = `${file.year}-${String(file.month).padStart(2, '0')}`;
    if (!groups.has(key)) groups.set(key, { key, year: file.year, month: file.month, files: [] });
    groups.get(key)!.files.push(file);
  }
  const order = (h: Holerite) => (h.kind === 'Pagamento' ? 0 : h.kind === 'Adiantamento' ? 1 : 2);
  return [...groups.values()]
    .sort((a, b) => b.key.localeCompare(a.key))
    .map(g => ({ ...g, files: g.files.sort((a, b) => order(a) - order(b) || a.fileName.localeCompare(b.fileName)) }));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Link assinado que força o download com o nome do arquivo. */
export function downloadUrl(signedUrl: string, fileName: string): string {
  const sep = signedUrl.includes('?') ? '&' : '?';
  return `${signedUrl}${sep}download=${encodeURIComponent(fileName)}`;
}
