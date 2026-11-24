-- Horosfy: afiliação pela página de recrutamento da Hotmart (recurso kind 'affiliate', troca um anterior se houver)
-- e liberado para todos os membros (estava só para admin).
UPDATE "Product" SET
  "resources" = COALESCE(
      (SELECT jsonb_agg(e) FROM jsonb_array_elements(COALESCE("resources", '[]'::jsonb)) AS e WHERE e->>'kind' IS DISTINCT FROM 'affiliate'),
      '[]'::jsonb
    ) || jsonb_build_array(jsonb_build_object(
      'kind', 'affiliate',
      'label', 'Afíliate en Hotmart',
      'url', 'https://affiliate.hotmart.com/affiliate-recruiting/view/4891H108647393'
    )),
  "active" = true,
  "updatedAt" = NOW()
WHERE "marketplace" = 'bank_offers' AND "externalId" = 'horosfy';
