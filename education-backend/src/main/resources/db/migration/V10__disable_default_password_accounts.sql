-- Disable demo accounts that still use the publicly documented seed password.
-- Accounts whose password was changed remain active.
UPDATE users
SET is_active = false
WHERE id IN (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333'
)
AND password_hash = '$2a$10$xDOeSfV2URpqfXI/UZREW.xgCRiqLcYmH0zxYrJsRyE1Vn2mtYlJ.';
