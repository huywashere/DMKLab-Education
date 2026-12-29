-- The disabled demo admin from V2/V10 still owns the username "admin".
-- Release that name only for the known, unchanged demo account.
UPDATE users
SET username = 'admin_demo_disabled'
WHERE id = '11111111-1111-1111-1111-111111111111'
  AND username = 'admin'
  AND email = 'admin@dmklab.edu.vn'
  AND is_active = false
  AND password_hash = '$2a$10$xDOeSfV2URpqfXI/UZREW.xgCRiqLcYmH0zxYrJsRyE1Vn2mtYlJ.'
  AND NOT EXISTS (SELECT 1 FROM users WHERE username = 'admin_demo_disabled');

-- The newly bootstrapped live administrator gets the requested login name.
UPDATE users
SET username = 'admin'
WHERE email = 'admin@dmklab.click'
  AND username = 'admin_1'
  AND role = 'SUPER_ADMIN'
  AND is_active = true
  AND NOT EXISTS (SELECT 1 FROM users WHERE username = 'admin');
