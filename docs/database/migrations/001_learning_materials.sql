BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE users ADD COLUMN IF NOT EXISTS student_number VARCHAR(10) UNIQUE
    CHECK (student_number ~ '^[0-9]{6,10}$');

ALTER TABLE products
    DROP CONSTRAINT IF EXISTS products_status_check,
    ADD CONSTRAINT products_status_check CHECK (status IN ('AVAILABLE','RESERVED','SOLD','EXCHANGED','BORROWED','HIDDEN')),
    ADD COLUMN IF NOT EXISTS doctor_name VARCHAR(60) CHECK (length(btrim(doctor_name)) >= 3),
    ADD COLUMN IF NOT EXISTS material_format VARCHAR(10) CHECK (material_format IN ('PRINTED','DIGITAL')),
    ADD COLUMN IF NOT EXISTS loan_period VARCHAR(16) CHECK (offer_type = 'BORROW' OR loan_period IS NULL)
        CHECK (loan_period IN ('WEEK','TWO_WEEKS','MONTH','SEMESTER','AGREED')),
    ADD COLUMN IF NOT EXISTS exchange_want VARCHAR(100)
        CHECK (exchange_want IS NULL OR (offer_type = 'EXCHANGE' AND length(btrim(exchange_want)) >= 3)),
    ADD COLUMN IF NOT EXISTS pickup_place VARCHAR(60),
    ALTER COLUMN condition DROP NOT NULL;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS exchange_offer_text VARCHAR(150)
    CHECK (exchange_offer_text IS NULL OR (order_type = 'EXCHANGE' AND length(btrim(exchange_offer_text)) > 0));

INSERT INTO categories (name) VALUES ('Books'), ('Slides') ON CONFLICT (name) DO NOTHING;

COMMIT;
