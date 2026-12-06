-- Holerites: PDFs no bucket privado "holerites", em pastas AAAA-MM/arquivo.pdf.
-- Os arquivos são enviados pelo agente com a chave de serviço (sem owner),
-- então o acesso de leitura é liberado só para a conta dona dos holerites.

DROP POLICY IF EXISTS "Dono pode ler holerites" ON storage.objects;

CREATE POLICY "Dono pode ler holerites"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'holerites'
        AND auth.uid() = '55ebd86c-cd06-4c41-a9f1-317d320141f0'::uuid
    );

-- Lista todos os holerites numa chamada só. Roda com as permissões de quem chama,
-- então a política acima decide o que aparece.
CREATE OR REPLACE FUNCTION public.list_holerites()
RETURNS TABLE (name TEXT, size BIGINT, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT o.name, (o.metadata->>'size')::BIGINT, o.created_at
    FROM storage.objects o
    WHERE o.bucket_id = 'holerites'
    ORDER BY o.name DESC;
$$;

REVOKE ALL ON FUNCTION public.list_holerites() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_holerites() TO authenticated;
