CREATE TABLE IF NOT EXISTS academic_courses (
    id             BIGSERIAL PRIMARY KEY,
    university_id  BIGINT NOT NULL REFERENCES universities(id),
    major_id       BIGINT NOT NULL REFERENCES majors(id),
    course_code    VARCHAR(20) NOT NULL,
    course_name    VARCHAR(150) NOT NULL,
    source_url     TEXT NOT NULL,
    UNIQUE (university_id, major_id, course_code)
);
