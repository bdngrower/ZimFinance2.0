import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, Loader2, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { MONTH_NAMES } from '../csvParser';
import {
  downloadUrl, formatFileSize, groupByMonth, Holerite, HOLERITES_BUCKET, parseHolerite,
} from '../lib/holerites';

// Links assinados valem 6 horas; ao reabrir a tela eles são gerados de novo.
const LINK_SECONDS = 6 * 60 * 60;

export function HoleritesView() {
  const [files, setFiles] = useState<Holerite[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number | 'todos'>('todos');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: listError } = await supabase.rpc('list_holerites');
    if (listError) {
      setError('Não foi possível carregar os holerites.');
      setLoading(false);
      return;
    }
    const parsed = ((data ?? []) as { name: string; size: number | null; created_at: string }[])
      .filter(row => row.name.toLowerCase().endsWith('.pdf'))
      .map(row => parseHolerite({ path: row.name, size: row.size ?? 0, createdAt: row.created_at }));
    setFiles(parsed);

    if (parsed.length > 0) {
      const { data: signed, error: signError } = await supabase.storage
        .from(HOLERITES_BUCKET)
        .createSignedUrls(parsed.map(f => f.path), LINK_SECONDS);
      if (signError) setError('Os holerites foram listados, mas os links não puderam ser gerados.');
      const map: Record<string, string> = {};
      for (const item of signed ?? []) {
        if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
      }
      setLinks(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const years = useMemo(() => Array.from(new Set<number>(files.map(f => f.year))).sort((a, b) => b - a), [files]);
  const groups = useMemo(
    () => groupByMonth(year === 'todos' ? files : files.filter(f => f.year === year)),
    [files, year],
  );

  return (
    <div className="p-4 lg:p-8 pb-24 lg:pb-8">
      <div className="max-w-2xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink/70">
            {loading ? 'Carregando…' : `${files.length} ${files.length === 1 ? 'holerite' : 'holerites'}`}
          </p>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface shadow-card text-xs font-semibold text-ink/80 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>

        {years.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label="Filtrar por ano">
            {(['todos', ...years] as const).map(y => (
              <button
                key={y}
                role="tab"
                aria-selected={year === y}
                onClick={() => setYear(y)}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${year === y ? 'bg-primary text-ink shadow-sm' : 'bg-surface text-ink/70 shadow-card'}`}
              >
                {y === 'todos' ? 'Todos' : y}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="bg-surface rounded-2xl shadow-card p-4 text-sm text-rose-700">{error}</div>
        )}

        {loading && files.length === 0 ? (
          <div className="flex justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : !error && files.length === 0 ? (
          <div className="bg-surface rounded-3xl shadow-card p-8 text-center space-y-2">
            <FileText className="w-8 h-8 mx-auto text-ink/40" />
            <p className="font-semibold text-ink">Nenhum holerite por aqui</p>
            <p className="text-xs text-ink/70">Os PDFs enviados para o bucket aparecem nesta tela.</p>
          </div>
        ) : (
          groups.map(group => (
            <section key={group.key} className="bg-surface rounded-3xl shadow-card overflow-hidden">
              <h3 className="px-5 pt-4 pb-2 text-sm font-bold text-ink">
                {MONTH_NAMES[group.month - 1] ?? group.key} de {group.year}
              </h3>
              <ul className="divide-y divide-ink/10">
                {group.files.map(file => {
                  const url = links[file.path];
                  return (
                    <li key={file.path} className="flex items-center gap-3 px-5 py-3">
                      <span className="w-10 h-10 rounded-2xl bg-soft flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-primary-dark" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink truncate">{file.kind}</p>
                        <p className="text-[11px] text-ink/60 truncate">{file.fileName} · {formatFileSize(file.size)}</p>
                      </div>
                      {url ? (
                        <>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Ver ${file.kind} de ${MONTH_NAMES[file.month - 1]} de ${file.year}`}
                            className="w-10 h-10 rounded-xl bg-soft flex items-center justify-center text-ink/80 hover:bg-primary/30"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                          <a
                            href={downloadUrl(url, file.fileName)}
                            aria-label={`Baixar ${file.fileName}`}
                            className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-ink hover:opacity-90"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        </>
                      ) : (
                        <span className="text-[11px] text-ink/50">sem link</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
