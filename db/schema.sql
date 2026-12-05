-- backticks are needed because the name contains a hyphen
CREATE DATABASE IF NOT EXISTS `studyspot-db`;
USE `studyspot-db`;

DROP VIEW IF EXISTS All_Spots;
DROP TABLE IF EXISTS Comment_Endorsement;
DROP TABLE IF EXISTS Review_Endorsement;
DROP TABLE IF EXISTS Photo;
DROP TABLE IF EXISTS Comment;
DROP TABLE IF EXISTS Review;
DROP TABLE IF EXISTS Indoor_Spot;
DROP TABLE IF EXISTS Outdoor_Spot;
DROP TABLE IF EXISTS Room;
DROP TABLE IF EXISTS Building_Hours;
DROP TABLE IF EXISTS Building;
DROP TABLE IF EXISTS Zip_Code;
DROP TABLE IF EXISTS User;

-- app users; email must be unique
CREATE TABLE User (
    username         VARCHAR(30)   PRIMARY KEY,
    first_name       VARCHAR(50)   NOT NULL,
    last_name        VARCHAR(50)   NOT NULL,
    email            VARCHAR(100)  NOT NULL UNIQUE,
    password         VARCHAR(255)  NOT NULL,   -- stores a hash, not plain text
    graduation_year  SMALLINT,                 -- null allowed (e.g. faculty)
    student_status   VARCHAR(20)   NOT NULL,
    CONSTRAINT chk_username_length CHECK (CHAR_LENGTH(username) >= 3),   -- at least 3 characters
    CONSTRAINT chk_email_format    CHECK (email LIKE '%_@_%._%'),        -- basic email shape
    CONSTRAINT chk_grad_year       CHECK (graduation_year BETWEEN 1950 AND 2035),   -- allows alumni
    CONSTRAINT chk_student_status  CHECK (student_status IN ('Undergraduate', 'Graduate', 'Alumni', 'Faculty'))
);

-- zip code determines city and state (split out during bcnf normalization)
CREATE TABLE Zip_Code (
    zip_code  CHAR(5)      PRIMARY KEY,
    city      VARCHAR(50)  NOT NULL,
    state     CHAR(2)      NOT NULL,
    CONSTRAINT chk_zip_length CHECK (CHAR_LENGTH(zip_code) = 5)
);

-- campus buildings; coordinates place indoor spots on the map
CREATE TABLE Building (
    building_id  INT           AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100)  NOT NULL,
    street       VARCHAR(100)  NOT NULL,
    zip_code     CHAR(5)       NOT NULL,
    latitude     DECIMAL(9,6)  NOT NULL,
    longitude    DECIMAL(9,6)  NOT NULL,
    UNIQUE (latitude, longitude),            -- no two buildings at the same point
    FOREIGN KEY (zip_code) REFERENCES Zip_Code(zip_code),
    CONSTRAINT chk_building_lat  CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_building_long CHECK (longitude BETWEEN -180 AND 180)
);

-- one row per day a building is open (multi-valued attribute of building)
CREATE TABLE Building_Hours (
    building_id  INT      NOT NULL,
    day_of_week  TINYINT  NOT NULL,   -- 1 = sunday, 7 = saturday
    open_time    TIME     NOT NULL,
    close_time   TIME     NOT NULL,   -- earlier than open_time means it closes after midnight
    PRIMARY KEY (building_id, day_of_week),
    FOREIGN KEY (building_id) REFERENCES Building(building_id) ON DELETE CASCADE,
    CONSTRAINT chk_day_of_week CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT chk_open_close  CHECK (open_time <> close_time)
);

-- weak entity: a room is identified by its building plus room number
CREATE TABLE Room (
    building_id  INT          NOT NULL,
    room_number  VARCHAR(10)  NOT NULL,
    floor        VARCHAR(10)  NOT NULL,
    PRIMARY KEY (building_id, room_number),
    FOREIGN KEY (building_id) REFERENCES Building(building_id) ON DELETE CASCADE
);

-- outdoor spots store their own coordinates
CREATE TABLE Outdoor_Spot (
    spot_id    INT           PRIMARY KEY,
    name       VARCHAR(100)  NOT NULL,
    latitude   DECIMAL(9,6)  NOT NULL,
    longitude  DECIMAL(9,6)  NOT NULL,
    CONSTRAINT chk_outdoor_lat  CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_outdoor_long CHECK (longitude BETWEEN -180 AND 180)
);

-- indoor spots are located in a room of a building
CREATE TABLE Indoor_Spot (
    spot_id      INT           PRIMARY KEY,
    name         VARCHAR(100)  NOT NULL,
    building_id  INT           NOT NULL,
    room_number  VARCHAR(10)   NOT NULL,
    FOREIGN KEY (building_id, room_number) REFERENCES Room(building_id, room_number)
);

-- reviews of a spot; each of the five scores is 0-5
CREATE TABLE Review (
    review_id           INT            AUTO_INCREMENT PRIMARY KEY,
    username            VARCHAR(30)    NOT NULL,
    spot_id             INT            NOT NULL,   -- must exist in outdoor_spot or indoor_spot (checked by trigger)
    wifi_score          TINYINT        NOT NULL,
    outlet_score        TINYINT        NOT NULL,
    comfort_score       TINYINT        NOT NULL,
    quietness_score     TINYINT        NOT NULL,
    spaciousness_score  TINYINT        NOT NULL,
    text_body           VARCHAR(2000),
    created_at          DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- set automatically on insert
    FOREIGN KEY (username) REFERENCES User(username) ON DELETE CASCADE,
    CONSTRAINT chk_wifi_score         CHECK (wifi_score BETWEEN 0 AND 5),
    CONSTRAINT chk_outlet_score       CHECK (outlet_score BETWEEN 0 AND 5),
    CONSTRAINT chk_comfort_score      CHECK (comfort_score BETWEEN 0 AND 5),
    CONSTRAINT chk_quietness_score    CHECK (quietness_score BETWEEN 0 AND 5),
    CONSTRAINT chk_spaciousness_score CHECK (spaciousness_score BETWEEN 0 AND 5)
);

-- weak entity: comments are numbered within their review
CREATE TABLE Comment (
    review_id    INT            NOT NULL,
    comment_num  INT            NOT NULL DEFAULT 0,   -- assigned by trg_comment_number
    username     VARCHAR(30)    NOT NULL,
    text_body    VARCHAR(1000)  NOT NULL,
    created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (review_id, comment_num),
    FOREIGN KEY (review_id) REFERENCES Review(review_id) ON DELETE CASCADE,
    FOREIGN KEY (username)  REFERENCES User(username)    ON DELETE CASCADE,
    CONSTRAINT chk_comment_not_blank CHECK (CHAR_LENGTH(TRIM(text_body)) > 0)   -- no empty comments
);

-- the image itself lives in a cloud storage bucket; filepath is its path there
CREATE TABLE Photo (
    photo_id   INT           AUTO_INCREMENT PRIMARY KEY,
    review_id  INT           NOT NULL,
    filepath   VARCHAR(255)  NOT NULL UNIQUE,
    FOREIGN KEY (review_id) REFERENCES Review(review_id) ON DELETE CASCADE
);

-- thumbs up/down on reviews; composite key allows one reaction per user per review
CREATE TABLE Review_Endorsement (
    username     VARCHAR(30)  NOT NULL,
    review_id    INT          NOT NULL,
    is_positive  BOOLEAN      NOT NULL,   -- true = thumbs up, false = thumbs down
    PRIMARY KEY (username, review_id),
    FOREIGN KEY (username)  REFERENCES User(username)    ON DELETE CASCADE,
    FOREIGN KEY (review_id) REFERENCES Review(review_id) ON DELETE CASCADE
);

-- thumbs up/down on comments; one reaction per user per comment
CREATE TABLE Comment_Endorsement (
    username     VARCHAR(30)  NOT NULL,
    review_id    INT          NOT NULL,
    comment_num  INT          NOT NULL,
    is_positive  BOOLEAN      NOT NULL,
    PRIMARY KEY (username, review_id, comment_num),
    FOREIGN KEY (username) REFERENCES User(username) ON DELETE CASCADE,
    FOREIGN KEY (review_id, comment_num) REFERENCES Comment(review_id, comment_num) ON DELETE CASCADE
);

CREATE VIEW All_Spots AS
SELECT o.spot_id, o.name, 'Outdoor' AS spot_type,
       o.latitude, o.longitude,
       NULL AS building_id, NULL AS building_name,
       NULL AS room_number, NULL AS floor
FROM Outdoor_Spot o
UNION ALL
SELECT i.spot_id, i.name, 'Indoor' AS spot_type,
       b.latitude, b.longitude,
       b.building_id, b.name AS building_name,
       i.room_number, r.floor
FROM Indoor_Spot i
JOIN Building b ON i.building_id = b.building_id
JOIN Room r     ON i.building_id = r.building_id AND i.room_number = r.room_number;

DELIMITER $$

-- review.spot_id can refer to either spot table, so it can't use a foreign key.
-- rejects a new review whose spot doesn't exist in either table
CREATE TRIGGER trg_review_check_spot_insert
BEFORE INSERT ON Review
FOR EACH ROW
BEGIN
    IF NEW.spot_id NOT IN (SELECT spot_id FROM Outdoor_Spot)
       AND NEW.spot_id NOT IN (SELECT spot_id FROM Indoor_Spot) THEN
        SIGNAL SQLSTATE '45000'   -- raises a custom error and cancels the insert
            SET MESSAGE_TEXT = 'Review must be about an existing study spot';
    END IF;
END$$

-- same check, but when an existing review is updated
CREATE TRIGGER trg_review_check_spot_update
BEFORE UPDATE ON Review
FOR EACH ROW
BEGIN
    IF NEW.spot_id NOT IN (SELECT spot_id FROM Outdoor_Spot)
       AND NEW.spot_id NOT IN (SELECT spot_id FROM Indoor_Spot) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Review must be about an existing study spot';
    END IF;
END$$

-- comment_num restarts for each review, so each new comment gets
-- the highest number on that review + 1
CREATE TRIGGER trg_comment_number
BEFORE INSERT ON Comment
FOR EACH ROW
BEGIN
    DECLARE max_num INT;

    -- highest comment number on this review (null if no comments yet)
    SELECT MAX(comment_num) INTO max_num
    FROM Comment
    WHERE review_id = NEW.review_id;

    IF max_num IS NULL THEN
        SET NEW.comment_num = 1;            -- first comment on this review
    ELSE
        SET NEW.comment_num = max_num + 1;  -- next number after the highest
    END IF;
END$$

DELIMITER ;

