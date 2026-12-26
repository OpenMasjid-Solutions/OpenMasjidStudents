-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 OpenMasjid-Solutions

-- WHO TO CHECK MEDICAL CONSENT FOR (0.54.0).
--
-- Until 0.54.0 a parent's "No" to emergency medical consent on the admission form was saved on the student
-- as "Yes". This writes down, ONCE and at the moment of upgrading, which students that can have happened to:
-- the parent's own answer is still on the inquiry, and it disagrees with the record. No student is changed.
--
-- A migration and not a query on every load, because later the same disagreement means something else: an
-- office that talks to the family and rightly changes a "No" to "Yes" must not be told it is our mistake.
-- A new install has no students when this runs, so it stores nothing and never shows the notice.
--
-- `instr` rather than JSON functions: a payload that is not valid JSON must not stop the app starting, and a
-- quote typed by a parent is stored escaped, so no free text can look like this answer.
INSERT INTO settings (key, value, updated_at)
SELECT 'consent_check_students', json_group_array(id), CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM (
  SELECT DISTINCT s.id FROM students s JOIN inquiries i ON i.student_id = s.id
  WHERE s.medical_consent = 1 AND instr(i.submitted_payload, '"medicalConsent":"no"') > 0
)
HAVING count(*) > 0;
