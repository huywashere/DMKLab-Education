-- Thêm câu trắc nghiệm cho các bài mẫu (Toán 10: mệnh đề, tập hợp, bất phương trình bậc nhất hai ẩn; Toán 6: số tự nhiên, lũy thừa).
-- Chỉ thêm khi bài học còn tồn tại; id cố định nên chạy lại hay admin đã sửa câu thì không bị trùng.
INSERT INTO quiz_questions (id, lesson_id, question, option_a, option_b, option_c, option_d, correct_answer, explanation, display_order)
SELECT v.id::uuid, v.lesson_id::uuid, v.question, v.a, v.b, v.c, v.d, v.ans, v.explanation, v.ord
FROM (VALUES
-- Bài 1 (Toán 10): Mệnh đề
('d0000002-0000-0000-0000-000000000101', 'c0000001-0000-0000-0000-000000000001', 'Mệnh đề nào sau đây SAI?', '2 là số nguyên tố chẵn duy nhất.', '√2 là số hữu tỉ.', 'Tổng ba góc trong một tam giác bằng 180°.', '0 là số tự nhiên.', 'B', '√2 là số vô tỉ (không viết được dưới dạng phân số a/b), nên mệnh đề "√2 là số hữu tỉ" sai.', 4),
('d0000002-0000-0000-0000-000000000102', 'c0000001-0000-0000-0000-000000000001', 'Phủ định của mệnh đề "∃x ∈ ℝ, x² < 0" là:', '∀x ∈ ℝ, x² < 0', '∃x ∈ ℝ, x² ≥ 0', '∀x ∈ ℝ, x² ≥ 0', '∃x ∈ ℝ, x² > 0', 'C', 'Phủ định của "∃x, P(x)" là "∀x, không P(x)". Phủ định của x² < 0 là x² ≥ 0.', 5),
('d0000002-0000-0000-0000-000000000103', 'c0000001-0000-0000-0000-000000000001', 'Với giá trị nào của x thì mệnh đề chứa biến "x² − 3x + 2 = 0" là mệnh đề đúng?', 'x = 0', 'x = 2', 'x = 3', 'x = −1', 'B', 'x² − 3x + 2 = (x − 1)(x − 2), bằng 0 khi x = 1 hoặc x = 2. Trong các đáp án chỉ có x = 2.', 6),
('d0000002-0000-0000-0000-000000000104', 'c0000001-0000-0000-0000-000000000001', 'Mệnh đề đảo của "Nếu một số chia hết cho 6 thì nó chia hết cho 3" là:', 'Nếu một số chia hết cho 3 thì nó chia hết cho 6.', 'Nếu một số không chia hết cho 6 thì nó không chia hết cho 3.', 'Nếu một số không chia hết cho 3 thì nó không chia hết cho 6.', 'Một số chia hết cho 6 khi và chỉ khi nó chia hết cho 3.', 'A', 'Mệnh đề đảo của "P ⇒ Q" là "Q ⇒ P". Mệnh đề đảo này sai, ví dụ 9 chia hết cho 3 nhưng không chia hết cho 6.', 7),

-- Bài 2 (Toán 10): Tập hợp và các phép toán
('d0000002-0000-0000-0000-000000000201', 'c0000001-0000-0000-0000-000000000002', 'Cho A = {1; 2; 3; 4} và B = {3; 4; 5}. Tập A ∩ B là:', '{3; 4}', '{1; 2; 3; 4; 5}', '{1; 2}', '{5}', 'A', 'A ∩ B gồm các phần tử thuộc cả A và B: 3 và 4.', 1),
('d0000002-0000-0000-0000-000000000202', 'c0000001-0000-0000-0000-000000000002', 'Cho A = {1; 2; 3; 4} và B = {3; 4; 5}. Tập A ∪ B là:', '{3; 4}', '{1; 2; 3; 4; 5}', '{1; 2; 5}', '{1; 2}', 'B', 'A ∪ B gồm các phần tử thuộc A hoặc thuộc B (mỗi phần tử ghi một lần).', 2),
('d0000002-0000-0000-0000-000000000203', 'c0000001-0000-0000-0000-000000000002', 'Cho A = {1; 2; 3; 4} và B = {3; 4; 5}. Tập A \ B là:', '{5}', '{3; 4}', '{1; 2}', '{1; 2; 5}', 'C', 'A \ B gồm các phần tử thuộc A nhưng không thuộc B: 1 và 2.', 3),
('d0000002-0000-0000-0000-000000000204', 'c0000001-0000-0000-0000-000000000002', 'Tập hợp {a; b; c} có bao nhiêu tập con?', '3', '6', '7', '8', 'D', 'Tập có n phần tử có 2ⁿ tập con. Với n = 3 có 2³ = 8 tập con, kể cả tập rỗng và chính nó.', 4),
('d0000002-0000-0000-0000-000000000205', 'c0000001-0000-0000-0000-000000000002', 'Cho A = [1; 5) và B = (3; 7]. Tập A ∩ B là:', '(3; 5)', '[1; 7]', '[3; 5]', '(3; 5]', 'A', 'Phần chung của hai khoảng là các x thỏa 3 < x < 5. Số 3 không thuộc B, số 5 không thuộc A, nên được (3; 5).', 5),
('d0000002-0000-0000-0000-000000000206', 'c0000001-0000-0000-0000-000000000002', 'Trong ℝ, phần bù của tập (−∞; 2] là:', '(−∞; 2)', '(2; +∞)', '[2; +∞)', 'ℝ', 'B', 'Phần bù gồm các số thực không thuộc (−∞; 2], tức là x > 2.', 6),

-- Bài 3 (Toán 10): Bất phương trình bậc nhất hai ẩn
('d0000002-0000-0000-0000-000000000301', 'c0000001-0000-0000-0000-000000000003', 'Bất phương trình nào sau đây là bất phương trình bậc nhất hai ẩn?', '2x + 3y > 5', 'x² + y < 1', 'xy ≥ 2', '3x − y² ≤ 0', 'A', 'Bất phương trình bậc nhất hai ẩn có dạng ax + by < c (hoặc >, ≤, ≥), với a, b không cùng bằng 0. Các câu khác có x², xy hoặc y².', 1),
('d0000002-0000-0000-0000-000000000302', 'c0000001-0000-0000-0000-000000000003', 'Cặp số (x; y) nào là một nghiệm của bất phương trình x + 2y < 4?', '(2; 1)', '(0; 3)', '(1; 1)', '(4; 0)', 'C', 'Thay (1; 1): 1 + 2 = 3 < 4, đúng. Các cặp khác cho 4, 6 và 4, không nhỏ hơn 4.', 2),
('d0000002-0000-0000-0000-000000000303', 'c0000001-0000-0000-0000-000000000003', 'Miền nghiệm của bất phương trình x + y > 2 KHÔNG chứa điểm nào sau đây?', '(2; 1)', '(0; 0)', '(3; 0)', '(1; 2)', 'B', 'Thay O(0; 0): 0 > 2 sai, nên O không thuộc miền nghiệm. Các điểm còn lại đều cho tổng bằng 3 > 2.', 3),
('d0000002-0000-0000-0000-000000000304', 'c0000001-0000-0000-0000-000000000003', 'Đường thẳng nào là bờ của miền nghiệm của bất phương trình 2x − y ≤ 3?', '2x − y = 3', '2x + y = 3', 'x − 2y = 3', '2x − y = 0', 'A', 'Bờ của miền nghiệm của ax + by ≤ c là đường thẳng ax + by = c.', 4),
('d0000002-0000-0000-0000-000000000305', 'c0000001-0000-0000-0000-000000000003', 'Điểm O(0; 0) thuộc miền nghiệm của bất phương trình nào sau đây?', 'x + y > 1', '2x − 3y < −1', '3x + y ≤ 2', 'x − y ≥ 1', 'C', 'Thay x = 0, y = 0: chỉ có 0 ≤ 2 là đúng.', 5),
('d0000002-0000-0000-0000-000000000306', 'c0000001-0000-0000-0000-000000000003', 'Bánh giá 10 nghìn đồng một cái, sữa giá 8 nghìn đồng một hộp. An mua x cái bánh và y hộp sữa với số tiền không quá 100 nghìn đồng. Bất phương trình đúng là:', '10x + 8y ≤ 100', '10x + 8y ≥ 100', '8x + 10y ≤ 100', '10x + 8y < 100', 'A', 'Số tiền là 10x + 8y (nghìn đồng). "Không quá 100" nghĩa là nhỏ hơn hoặc bằng 100.', 6),

-- Bài 1 (Toán 6): Tập hợp số tự nhiên, phép cộng và trừ
('d0000002-0000-0000-0000-000000000401', 'c0000001-0000-0000-0000-000000000004', 'Số tự nhiên nhỏ nhất là:', '1', '0', '10', 'Không có số nhỏ nhất', 'B', 'Tập số tự nhiên ℕ = {0; 1; 2; 3; ...}, số nhỏ nhất là 0.', 1),
('d0000002-0000-0000-0000-000000000402', 'c0000001-0000-0000-0000-000000000004', 'Tính nhanh: 25 + 37 + 75', '127', '137', '147', '237', 'B', 'Nhóm 25 + 75 = 100, rồi 100 + 37 = 137.', 2),
('d0000002-0000-0000-0000-000000000403', 'c0000001-0000-0000-0000-000000000004', 'Tìm x, biết x − 15 = 27.', '12', '32', '42', '52', 'C', 'Số bị trừ bằng hiệu cộng số trừ: x = 27 + 15 = 42.', 3),
('d0000002-0000-0000-0000-000000000404', 'c0000001-0000-0000-0000-000000000004', 'Tập hợp các số tự nhiên khác 0 được kí hiệu là:', 'ℕ', 'ℕ*', 'ℤ', 'ℚ', 'B', 'ℕ* = {1; 2; 3; ...} là tập các số tự nhiên khác 0.', 4),
('d0000002-0000-0000-0000-000000000405', 'c0000001-0000-0000-0000-000000000004', 'Số liền trước của 1000 là:', '999', '1001', '990', '100', 'A', 'Số liền trước kém số đã cho 1 đơn vị: 1000 − 1 = 999.', 5),

-- Bài 2 (Toán 6): Lũy thừa với số mũ tự nhiên
('d0000002-0000-0000-0000-000000000501', 'c0000001-0000-0000-0000-000000000005', '2⁵ bằng:', '10', '25', '32', '64', 'C', '2⁵ = 2 · 2 · 2 · 2 · 2 = 32.', 1),
('d0000002-0000-0000-0000-000000000502', 'c0000001-0000-0000-0000-000000000005', 'Viết 3² · 3⁴ dưới dạng một lũy thừa:', '3⁶', '3⁸', '9⁶', '3²', 'A', 'Nhân hai lũy thừa cùng cơ số thì giữ cơ số và cộng số mũ: 3² · 3⁴ = 3²⁺⁴ = 3⁶.', 2),
('d0000002-0000-0000-0000-000000000503', 'c0000001-0000-0000-0000-000000000005', 'Viết 5⁷ : 5³ dưới dạng một lũy thừa:', '5¹⁰', '5⁴', '1⁴', '5²¹', 'B', 'Chia hai lũy thừa cùng cơ số (khác 0) thì giữ cơ số và trừ số mũ: 5⁷ : 5³ = 5⁷⁻³ = 5⁴.', 3),
('d0000002-0000-0000-0000-000000000504', 'c0000001-0000-0000-0000-000000000005', 'Giá trị của 10⁴ là:', '40', '1 000', '10 000', '100 000', 'C', '10⁴ là số 1 theo sau bởi 4 chữ số 0: 10 000.', 4),
('d0000002-0000-0000-0000-000000000505', 'c0000001-0000-0000-0000-000000000005', 'Với a ≠ 0, a⁰ bằng:', '0', 'a', '1', 'Không xác định', 'C', 'Quy ước: a⁰ = 1 với mọi a ≠ 0.', 5),
('d0000002-0000-0000-0000-000000000506', 'c0000001-0000-0000-0000-000000000005', 'Số nào sau đây là số chính phương?', '20', '50', '81', '99', 'C', 'Số chính phương là bình phương của một số tự nhiên: 81 = 9².', 6)
) AS v(id, lesson_id, question, a, b, c, d, ans, explanation, ord)
WHERE EXISTS (SELECT 1 FROM lessons l WHERE l.id = v.lesson_id::uuid)
ON CONFLICT (id) DO NOTHING;
