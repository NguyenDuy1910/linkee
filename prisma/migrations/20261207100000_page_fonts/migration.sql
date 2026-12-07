-- Creator page fonts: the 6 kinds (sans, serif, …) become Google font families (lib/bio.ts FONTS),
-- and the 8 Background gradients are redrawn in soft tones (lib/bio.ts BACKGROUND_GRADIENTS), each old
-- gradient to the new one of the same hue. Live page (BioPage.theme) and unpublished draft
-- (BioPage.draft -> 'theme'). No aliases stay in code, so every stored value moves here.

CREATE TEMP TABLE "_font_map" ("old" TEXT PRIMARY KEY, "new" TEXT NOT NULL);
INSERT INTO "_font_map" ("old", "new") VALUES
  ('sans', 'inter'),
  ('serif', 'fraunces'),
  ('mono', 'space-mono'),
  ('rounded', 'nunito'),
  ('display', 'bricolage-grotesque'),
  ('script', 'caveat');

CREATE TEMP TABLE "_gradient_map" ("old" TEXT PRIMARY KEY, "new" TEXT NOT NULL);
INSERT INTO "_gradient_map" ("old", "new") VALUES
  ('linear-gradient(160deg, #ffb88c 0%, #de6fa1 100%)', 'linear-gradient(160deg, #f7e1d3 0%, #e9b7c0 100%)'),
  ('linear-gradient(180deg, #f3efff 0%, #e6defc 100%)', 'linear-gradient(180deg, #efecf7 0%, #d9d2ec 100%)'),
  ('linear-gradient(160deg, #a1c4fd 0%, #c2e9fb 100%)', 'linear-gradient(160deg, #e3edf5 0%, #bccfe3 100%)'),
  ('linear-gradient(160deg, #d4fc79 0%, #96e6a1 100%)', 'linear-gradient(160deg, #e8eddf 0%, #bfcdb0 100%)'),
  ('linear-gradient(160deg, #f6d365 0%, #fda085 100%)', 'linear-gradient(160deg, #f6ead6 0%, #e6c29e 100%)'),
  ('linear-gradient(160deg, #fbc2eb 0%, #a6c1ee 100%)', 'linear-gradient(160deg, #f3dfe6 0%, #c9d0ea 100%)'),
  ('linear-gradient(180deg, #0b1020 0%, #151b33 100%)', 'linear-gradient(180deg, #2b3047 0%, #171a26 100%)'),
  ('linear-gradient(160deg, #434343 0%, #000000 100%)', 'linear-gradient(160deg, #3b3734 0%, #1b1918 100%)');

-- ── Fonts ─────────────────────────────────────────────────────────────
UPDATE "BioPage" AS p
SET "theme" = jsonb_set(p."theme", '{font}', to_jsonb(m."new"))
FROM "_font_map" AS m
WHERE p."theme" ->> 'font' = m."old";

UPDATE "BioPage" AS p
SET "draft" = jsonb_set(p."draft", '{theme,font}', to_jsonb(m."new"))
FROM "_font_map" AS m
WHERE p."draft" -> 'theme' ->> 'font' = m."old";

-- ── Gradients ─────────────────────────────────────────────────────────
UPDATE "BioPage" AS p
SET "theme" = jsonb_set(p."theme", '{background}', to_jsonb(m."new"))
FROM "_gradient_map" AS m
WHERE p."theme" ->> 'background' = m."old";

UPDATE "BioPage" AS p
SET "draft" = jsonb_set(p."draft", '{theme,background}', to_jsonb(m."new"))
FROM "_gradient_map" AS m
WHERE p."draft" -> 'theme' ->> 'background' = m."old";

DROP TABLE "_font_map";
DROP TABLE "_gradient_map";
