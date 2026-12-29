-- Apply only after registration, listings, orders and CSV clients send the new fields.
-- Abort without changing any records if old data still needs manual review.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE users ADD CONSTRAINT student_number_required
    CHECK (role <> 'STUDENT' OR student_number IS NOT NULL);
ALTER TABLE products
    ADD CONSTRAINT listing_no_sale CHECK (offer_type IN ('BORROW','EXCHANGE') AND price IS NULL),
    ADD CONSTRAINT listing_details_required CHECK (
        doctor_name IS NOT NULL AND
        ((condition IS NOT NULL AND material_format IS NULL) OR
         (condition IS NULL AND material_format IS NOT NULL AND isbn IS NULL)) AND
        ((offer_type = 'BORROW' AND loan_period IS NOT NULL) OR
         (offer_type = 'EXCHANGE' AND exchange_want IS NOT NULL))
    );
ALTER TABLE orders ADD CONSTRAINT order_details_required CHECK (
    order_type = 'BORROW' OR (order_type = 'EXCHANGE' AND exchange_offer_text IS NOT NULL)
);

COMMIT;
