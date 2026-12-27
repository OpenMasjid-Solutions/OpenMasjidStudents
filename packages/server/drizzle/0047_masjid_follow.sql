-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 OpenMasjid-Solutions

-- AN INSTALL ALREADY IN USE FOLLOWS NOTHING (0.54.0).
--
-- From 0.54.0 the school's name, logo and contact details can come from the masjid profile in OpenMasjidOS.
-- A new install follows it, and that is what having no `masjid_follow` row means. Anybody updating gets an
-- empty list instead, so nothing they saved, and nothing they left blank on purpose, changes by itself.
--
-- Any setting, account or student at all counts as in use. On a new database this runs before the app has
-- written anything, so all three are empty. If in doubt it says "in use", which is the side that changes nothing.
INSERT INTO settings (key, value, updated_at)
SELECT 'masjid_follow', '[]', CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE EXISTS (SELECT 1 FROM settings) OR EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM students);
