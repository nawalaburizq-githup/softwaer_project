-- UniMarket – PostgreSQL schema (Neon)


CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Reference data 

CREATE TABLE IF NOT EXISTS universities (
    id    BIGSERIAL PRIMARY KEY,
    name  VARCHAR(150) NOT NULL UNIQUE,
    city  VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS majors (
    id       BIGSERIAL PRIMARY KEY,
    name     VARCHAR(150) NOT NULL UNIQUE,
    faculty  VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS categories (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(80) NOT NULL UNIQUE,
    parent_id  BIGINT REFERENCES categories(id) ON DELETE SET NULL
);

-- Core

CREATE TABLE IF NOT EXISTS users (
    id             BIGSERIAL PRIMARY KEY,
    full_name      VARCHAR(120) NOT NULL,
    email          VARCHAR(150) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    phone          VARCHAR(20),
    role           VARCHAR(20)  NOT NULL DEFAULT 'STUDENT'
                   CHECK (role IN ('STUDENT', 'MODERATOR', 'ADMIN')),
    university_id  BIGINT REFERENCES universities(id),
    major_id       BIGINT REFERENCES majors(id),
    is_active      BOOLEAN   NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP NOT NULL DEFAULT now(),
    updated_at     TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
    id               BIGSERIAL PRIMARY KEY,
    owner_id         BIGINT NOT NULL REFERENCES users(id),
    category_id      BIGINT NOT NULL REFERENCES categories(id),
    major_id         BIGINT REFERENCES majors(id),
    university_id    BIGINT REFERENCES universities(id),
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    course_code      VARCHAR(20),
    course_name      VARCHAR(150),
    isbn             VARCHAR(20),
    author           VARCHAR(150),
    cover_image_url  VARCHAR(500),
    price            NUMERIC(10,2) CHECK (price IS NULL OR price >= 0),
    condition        VARCHAR(20) NOT NULL
                     CHECK (condition IN ('NEW', 'LIKE_NEW', 'GOOD', 'FAIR')),
    offer_type       VARCHAR(20) NOT NULL
                     CHECK (offer_type IN ('SALE', 'BORROW', 'EXCHANGE')),
    status           VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
                     CHECK (status IN ('AVAILABLE', 'RESERVED', 'SOLD', 'BORROWED', 'HIDDEN')),
    view_count       INT       NOT NULL DEFAULT 0,
    created_at       TIMESTAMP NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP NOT NULL DEFAULT now(),
    deleted_at       TIMESTAMP,
    CONSTRAINT chk_sale_has_price
        CHECK (offer_type <> 'SALE' OR price IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_products_filter ON products (status, offer_type, category_id);
CREATE INDEX IF NOT EXISTS idx_products_owner  ON products (owner_id);
CREATE INDEX IF NOT EXISTS idx_products_isbn   ON products (isbn);
CREATE INDEX IF NOT EXISTS idx_products_title_trgm  ON products USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_course_trgm ON products USING GIN (course_name gin_trgm_ops);

CREATE TABLE IF NOT EXISTS product_images (
    id          BIGSERIAL PRIMARY KEY,
    product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url         VARCHAR(500) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
    id                  BIGSERIAL PRIMARY KEY,
    product_id          BIGINT NOT NULL REFERENCES products(id),
    requester_id        BIGINT NOT NULL REFERENCES users(id),
    order_type          VARCHAR(20) NOT NULL
                        CHECK (order_type IN ('SALE', 'BORROW', 'EXCHANGE')),
    status              VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED',
                                          'CANCELLED', 'COMPLETED', 'RETURNED')),
    offered_product_id  BIGINT REFERENCES products(id),
    borrow_start        DATE,
    borrow_end          DATE,
    note                TEXT,
    cancelled_by        BIGINT REFERENCES users(id),
    completed_at        TIMESTAMP,
    returned_at         TIMESTAMP,
    created_at          TIMESTAMP NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT chk_borrow_dates
        CHECK (borrow_end IS NULL OR borrow_start IS NULL OR borrow_end >= borrow_start),
    CONSTRAINT chk_returned_only_borrow
        CHECK (status <> 'RETURNED' OR order_type = 'BORROW')
);

CREATE INDEX IF NOT EXISTS idx_orders_product          ON orders (product_id);
CREATE INDEX IF NOT EXISTS idx_orders_requester_status ON orders (requester_id, status);
-- One PENDING order per product per requester (Decision 7 allows re-requesting after REJECTED)
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_one_pending
    ON orders (product_id, requester_id) WHERE status = 'PENDING';

CREATE TABLE IF NOT EXISTS favorites (
    user_id     BIGINT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
    product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at  TIMESTAMP NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS reports (
    id           BIGSERIAL PRIMARY KEY,
    reporter_id  BIGINT NOT NULL REFERENCES users(id),
    product_id   BIGINT NOT NULL REFERENCES products(id),
    reason       VARCHAR(30) NOT NULL
                 CHECK (reason IN ('SPAM', 'INAPPROPRIATE', 'FAKE', 'OTHER')),
    details      TEXT,
    status       VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                 CHECK (status IN ('PENDING', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN')),
    reviewed_by  BIGINT REFERENCES users(id),
    reviewed_at  TIMESTAMP,
    created_at   TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT uq_reports_once UNIQUE (reporter_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);

--  Personalization 

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id                  BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    preferred_major_id       BIGINT REFERENCES majors(id),
    preferred_university_id  BIGINT REFERENCES universities(id),
    preferred_city           VARCHAR(100),
    email_notifications      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_notification_categories (
    user_id      BIGINT NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
    category_id  BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, category_id)
);

-- Bulk import
CREATE TABLE IF NOT EXISTS import_jobs (
    id            BIGSERIAL PRIMARY KEY,
    admin_id      BIGINT NOT NULL REFERENCES users(id),
    file_name     VARCHAR(255) NOT NULL,
    total_rows    INT NOT NULL DEFAULT 0,
    success_rows  INT NOT NULL DEFAULT 0,
    failed_rows   INT NOT NULL DEFAULT 0,
    status        VARCHAR(20) NOT NULL DEFAULT 'PREVIEW'
                  CHECK (status IN ('PREVIEW', 'CONFIRMED', 'COMPLETED', 'FAILED')),
    created_at    TIMESTAMP NOT NULL DEFAULT now()
);

--Starter data 

INSERT INTO categories (name) VALUES
    ('Books'), ('References'), ('Tools'), ('Devices')
ON CONFLICT (name) DO NOTHING;
