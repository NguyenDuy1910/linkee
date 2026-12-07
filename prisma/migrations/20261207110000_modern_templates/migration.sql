-- Modern templates: the 10 illustrated templates (SVG art, hard button shadows) become the 10 photo-led,
-- muted ones in lib/bio.ts TEMPLATE_BASE, each old template to the new one of the closest mood.
-- Only theme.preset moves; font, corners, button style and colors already stored stay as they are.
-- Live page (BioPage.theme) and unpublished draft (BioPage.draft -> 'theme').

CREATE TEMP TABLE "_template_map" ("old" TEXT PRIMARY KEY, "new" TEXT NOT NULL);
INSERT INTO "_template_map" ("old", "new") VALUES
  ('minimal', 'minimal'),
  ('pop', 'minimal'),
  ('midnight', 'noir'),
  ('sunset', 'clay'),
  ('forest', 'sage'),
  ('lavender', 'dusk'),
  ('sand', 'linen'),
  ('terrazzo', 'linen'),
  ('ocean', 'cobalt'),
  ('bloom', 'blush');

UPDATE "BioPage" AS p
SET "theme" = jsonb_set(p."theme", '{preset}', to_jsonb(m."new"))
FROM "_template_map" AS m
WHERE p."theme" ->> 'preset' = m."old" AND m."old" <> m."new";

UPDATE "BioPage" AS p
SET "draft" = jsonb_set(p."draft", '{theme,preset}', to_jsonb(m."new"))
FROM "_template_map" AS m
WHERE p."draft" -> 'theme' ->> 'preset' = m."old" AND m."old" <> m."new";

DROP TABLE "_template_map";
