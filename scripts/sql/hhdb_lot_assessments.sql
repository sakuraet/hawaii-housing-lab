-- Assessed land and building value per lot and tax year, for the five-year
-- development curve (scripts/fit-pdev-apartments.mjs) and the map's
-- existing-use classes (scripts/add-map-existing-use.mjs).
--
-- Source: UHERO's Hawaiʻi Housing Database (HHDB), table `assessments`, the
-- counties' QPub assessment records. Read only; needs the UH VPN. The results
-- are not redistributed: save them under data/ (git ignores it).
--
--   mysql -h <host> -u <user> -p hawaii_housing_database --batch --raw \
--     < scripts/sql/hhdb_lot_assessments.sql > data/hhdb_lot_assessments.tsv
--
-- A lot is the TMK without its condominium unit code (I-Z-S-PPP-PPP), so a
-- condominium's units add up to their lot. Oʻahu for 2016-2026 (the fit),
-- Maui and Hawaiʻi County for 2026 (their map classes); Kauaʻi publishes no
-- assessed values.
SET SESSION TRANSACTION READ ONLY;
SELECT SUBSTRING(tmk, 1, 13) AS lot, tax_year, COUNT(*) AS nrec,
       SUM(COALESCE(assessed_land_value, 0)) AS land,
       SUM(COALESCE(assessed_building_value, 0)) AS bldg
FROM assessments
WHERE (tmk LIKE '1-%' AND tax_year BETWEEN 2016 AND 2026)
   OR (tmk REGEXP '^[23]-' AND tax_year = 2026)
GROUP BY SUBSTRING(tmk, 1, 13), tax_year;
