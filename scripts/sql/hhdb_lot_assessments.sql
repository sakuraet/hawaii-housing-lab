-- Assessed land and building value per lot and tax year, for refitting the
-- five-year development curve (scripts/fit-pdev-apartments.mjs). The map
-- files take their 2026 values from the counties' public rolls instead
-- (scripts/fetch-assessments.mjs).
--
-- Source: UHERO's Hawaiʻi Housing Database (HHDB), table `assessments`, the
-- counties' QPub assessment records. Read only; needs the UH VPN. The results
-- are not redistributed: save them under data/ (git ignores it).
--
--   mysql -h <host> -u <user> -p hawaii_housing_database --batch --raw \
--     < scripts/sql/hhdb_lot_assessments.sql > data/hhdb_lot_assessments.tsv
--
-- A lot is the TMK without its condominium unit code (I-Z-S-PPP-PPP), so a
-- condominium's units add up to their lot. The fit uses Oʻahu, 2017-2025;
-- the query also returns Maui and Hawaiʻi County for 2026. Kauaʻi publishes
-- no assessed values.
SET SESSION TRANSACTION READ ONLY;
SELECT SUBSTRING(tmk, 1, 13) AS lot, tax_year, COUNT(*) AS nrec,
       SUM(COALESCE(assessed_land_value, 0)) AS land,
       SUM(COALESCE(assessed_building_value, 0)) AS bldg
FROM assessments
WHERE (tmk LIKE '1-%' AND tax_year BETWEEN 2016 AND 2026)
   OR (tmk REGEXP '^[23]-' AND tax_year = 2026)
GROUP BY SUBSTRING(tmk, 1, 13), tax_year;
