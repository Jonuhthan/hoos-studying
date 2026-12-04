-- Hoos Studying: CS 4750 Milestone 2
-- Jonathan Lam (rgm6yp), Andrey Moore (pvz5hs)

CREATE DATABASE IF NOT EXISTS `studyspot-db`;
USE `studyspot-db`;

-- drop tables if they exist, only for clean start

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

-- create table statements

CREATE TABLE User (
    username         VARCHAR(30)   PRIMARY KEY,
    first_name       VARCHAR(50)   NOT NULL,
    last_name        VARCHAR(50)   NOT NULL,
    email            VARCHAR(100)  NOT NULL UNIQUE,
    password         VARCHAR(255)  NOT NULL,   -- maybe store a hash? not sure yet with how to handle google auth
    graduation_year  SMALLINT,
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

-- buildings on grounds; coordinates place indoor spots on the map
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
    spot_id             INT            NOT NULL,   -- must exist in outdoor_spot or indoor_spot which is checked by our trigger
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


-- also creating a view for all spots
-- combines indoor and outdoor spots into one list where indoor spots take their coordinates from their building and 
-- outdoor spots get null for building/room columns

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



-- triggers; delimiter is changed so the semicolons inside each trigger

DELIMITER $$

-- rejects a new review whose spot doesn't exist in either table (indoor or outdoor)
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


-- seed data

-- users 
INSERT INTO User (username, first_name, last_name, email, password, graduation_year, student_status) VALUES
('ahoosman',     'Andrey',   'Moore',  'ahoosman@virginia.edu',     'oauth-placeholder', 2027, 'Undergraduate'),
('jonhaolam',    'Jonathan',    'Lam', 'jonhaolam@virginia.edu',    'oauth-placeholder', 2027, 'Undergraduate'),
('cav_man',      'Cav',    'Man', 'cav_man@virginia.edu',      'oauth-placeholder', 2026, 'Graduate');

INSERT INTO Zip_Code (zip_code, city, state) VALUES
('22903', 'Charlottesville', 'VA'),
('22904', 'Charlottesville', 'VA'),
('22908', 'Charlottesville', 'VA');

-- buildings. 1-9 are libraries and the original mock buildings; 10+ come from the
-- its classroom list. coordinates are approximate, and buildings with no street
-- number on record just list the road they sit on
INSERT INTO Building (building_id, name, street, zip_code, latitude, longitude) VALUES
(1, 'Clemons Library', '164 McCormick Rd', '22903', 38.036300, -78.505800),
(2, 'Newcomb Hall', '180 McCormick Rd', '22903', 38.035600, -78.506900),
(3, 'Chemistry Building', '409 McCormick Rd', '22904', 38.033700, -78.511200),
(4, 'Gilmer Hall', '485 McCormick Rd', '22904', 38.034300, -78.513500),
(5, 'Clark Hall (Brown Library)', '291 McCormick Rd', '22903', 38.033100, -78.507600),
(6, 'Shannon Library', '160 McCormick Rd', '22904', 38.036700, -78.505100),
(7, 'Campbell Hall (Fine Arts Library)', '110 Bayly Dr', '22903', 38.038200, -78.504600),
(8, 'Old Cabell Hall (Music Library)', 'South Lawn', '22904', 38.032900, -78.504400),
(9, 'Harrison Institute / Small Special Collections', '170 McCormick Rd', '22904', 38.036000, -78.504900),
(10, 'Astronomy Building', '530 McCormick Rd', '22904', 38.035000, -78.514600),
(11, 'Brooks Hall', '1702 University Ave', '22904', 38.036700, -78.501900),
(12, 'Bryan Hall', 'Jefferson Park Ave', '22903', 38.031900, -78.504200),
(13, 'Chemical Engineering Building', '102 Engineers Way', '22904', 38.032800, -78.510600),
(14, 'Claude Moore Nursing Education Building', '225 Jeanette Lancaster Way', '22903', 38.031600, -78.499300),
(15, 'Clinical Department Wing', '1215 Lee St', '22908', 38.031000, -78.499000),
(16, 'Cocke Hall', 'South Lawn', '22904', 38.033200, -78.504900),
(17, 'School of Data Science', '1919 Ivy Rd', '22903', 38.037600, -78.509700),
(18, 'Dell 1', 'Emmet St S', '22903', 38.036300, -78.507900),
(19, 'Dell 2', 'Emmet St S', '22903', 38.036100, -78.508300),
(20, 'Drama Building', '109 Culbreth Rd', '22903', 38.037900, -78.503800),
(21, 'Fayerweather Hall', 'Rugby Rd', '22903', 38.038500, -78.502900),
(22, 'French House', '1404 Jefferson Park Ave', '22903', 38.030300, -78.508400),
(23, 'Gibson Hall', '1540 Jefferson Park Ave', '22903', 38.031100, -78.506300),
(24, 'Jesser Hall', 'Engineers Way', '22904', 38.032500, -78.509900),
(25, 'Kerchof Hall', 'Engineers Way', '22904', 38.032700, -78.509500),
(26, 'McLeod Hall', '202 Jeanette Lancaster Way', '22903', 38.031300, -78.500100),
(27, 'Mechanical Engineering Building', '122 Engineers Way', '22904', 38.032300, -78.511500),
(28, 'Minor Hall', 'McCormick Rd', '22904', 38.033600, -78.505800),
(29, 'Monroe Hall', '248 McCormick Rd', '22903', 38.035100, -78.506000),
(30, 'Nau Hall', '1540 Jefferson Park Ave', '22903', 38.031400, -78.505700),
(31, 'New Cabell Hall', 'South Lawn', '22904', 38.032300, -78.504900),
(32, 'Olsson Hall', '151 Engineers Way', '22904', 38.031800, -78.510500),
(33, 'Pavilion V', 'The Lawn', '22903', 38.034700, -78.503900),
(34, 'Pavilion VIII', 'The Lawn', '22903', 38.034200, -78.503000),
(35, 'Physics Building', '382 McCormick Rd', '22904', 38.034000, -78.509800),
(36, 'Randall Hall', 'McCormick Rd', '22904', 38.034500, -78.505600),
(37, 'Rice Hall', '85 Engineers Way', '22903', 38.031600, -78.510900),
(38, 'Ridley Hall', '417 Emmet St S', '22903', 38.033300, -78.510600),
(39, 'Robertson Hall', '125 Ruppel Dr', '22903', 38.032600, -78.503800),
(40, 'Rotunda', '1826 University Ave', '22904', 38.035600, -78.503400),
(41, 'Rouss Hall', 'South Lawn', '22904', 38.033100, -78.504000),
(42, 'Shannon House', '435 Tree House Dr', '22903', 38.037800, -78.517500),
(43, 'Shea House', '400 Monroe Ln', '22903', 38.030700, -78.500900),
(44, 'Thornton Hall', '351 McCormick Rd', '22904', 38.033100, -78.510100),
(45, 'Warner Hall', 'McCormick Rd', '22904', 38.033900, -78.509000),
(46, 'Wilsdorf Hall', '395 McCormick Rd', '22904', 38.033400, -78.511300),
(47, 'Wilson Hall', 'McCormick Rd', '22904', 38.033600, -78.507000);

-- hours: 1 = sunday ... 7 = saturday. if close is before open, means after midnight.
-- 24 hour days are stored as 00:00-23:59. a missing day means closed.
-- library hours were grabbed from the uva library site (https://library.virginia.edu/hours),
-- while typical academic building hours were collected from google searches of each classroom building listed in the uva classroom site (https://classrooms.its.virginia.edu/list)
INSERT INTO Building_Hours (building_id, day_of_week, open_time, close_time) VALUES
(1, 1, '10:00', '02:00'), (1, 2, '08:00', '00:00'), (1, 3, '00:00', '23:59'), (1, 4, '00:00', '23:59'), (1, 5, '00:00', '23:59'), (1, 6, '00:00', '23:59'), (1, 7, '00:00', '23:59'),
(2, 1, '09:00', '23:00'), (2, 2, '07:00', '23:00'), (2, 3, '07:00', '23:00'), (2, 4, '07:00', '23:00'), (2, 5, '07:00', '23:00'), (2, 6, '07:00', '23:00'), (2, 7, '09:00', '23:00'),
(3, 2, '07:00', '22:00'), (3, 3, '07:00', '22:00'), (3, 4, '07:00', '22:00'), (3, 5, '07:00', '22:00'), (3, 6, '07:00', '20:00'),
(4, 2, '07:00', '22:00'), (4, 3, '07:00', '22:00'), (4, 4, '07:00', '22:00'), (4, 5, '07:00', '22:00'), (4, 6, '07:00', '20:00'),
(5, 1, '10:00', '02:00'), (5, 2, '08:00', '02:00'), (5, 3, '08:00', '02:00'), (5, 4, '08:00', '02:00'), (5, 5, '08:00', '02:00'), (5, 6, '08:00', '21:00'), (5, 7, '09:00', '18:00'),
(6, 1, '10:00', '02:00'), (6, 2, '08:00', '02:00'), (6, 3, '08:00', '02:00'), (6, 4, '08:00', '02:00'), (6, 5, '08:00', '02:00'), (6, 6, '08:00', '21:00'), (6, 7, '09:00', '18:00'),
(7, 1, '13:00', '23:00'), (7, 2, '09:00', '23:00'), (7, 3, '09:00', '23:00'), (7, 4, '09:00', '23:00'), (7, 5, '09:00', '23:00'), (7, 6, '09:00', '18:00'),
(8, 1, '13:00', '23:00'), (8, 2, '09:00', '23:00'), (8, 3, '09:00', '23:00'), (8, 4, '09:00', '23:00'), (8, 5, '09:00', '23:00'), (8, 6, '09:00', '18:00'),
(9, 2, '09:00', '17:00'), (9, 3, '09:00', '17:00'), (9, 4, '09:00', '19:00'), (9, 5, '09:00', '19:00'), (9, 6, '09:00', '17:00'),
(10, 2, '07:00', '22:00'), (10, 3, '07:00', '22:00'), (10, 4, '07:00', '22:00'), (10, 5, '07:00', '22:00'), (10, 6, '07:00', '20:00'),
(11, 2, '07:00', '22:00'), (11, 3, '07:00', '22:00'), (11, 4, '07:00', '22:00'), (11, 5, '07:00', '22:00'), (11, 6, '07:00', '20:00'),
(12, 2, '07:00', '22:00'), (12, 3, '07:00', '22:00'), (12, 4, '07:00', '22:00'), (12, 5, '07:00', '22:00'), (12, 6, '07:00', '20:00'),
(13, 2, '07:00', '22:00'), (13, 3, '07:00', '22:00'), (13, 4, '07:00', '22:00'), (13, 5, '07:00', '22:00'), (13, 6, '07:00', '20:00'),
(14, 2, '07:00', '22:00'), (14, 3, '07:00', '22:00'), (14, 4, '07:00', '22:00'), (14, 5, '07:00', '22:00'), (14, 6, '07:00', '20:00'),
(15, 1, '00:00', '23:59'), (15, 2, '00:00', '23:59'), (15, 3, '00:00', '23:59'), (15, 4, '00:00', '23:59'), (15, 5, '00:00', '23:59'), (15, 6, '00:00', '23:59'), (15, 7, '00:00', '23:59'),
(16, 2, '07:00', '22:00'), (16, 3, '07:00', '22:00'), (16, 4, '07:00', '22:00'), (16, 5, '07:00', '22:00'), (16, 6, '07:00', '20:00'),
(17, 1, '12:00', '22:00'), (17, 2, '07:00', '22:00'), (17, 3, '07:00', '22:00'), (17, 4, '07:00', '22:00'), (17, 5, '07:00', '22:00'), (17, 6, '07:00', '20:00'), (17, 7, '10:00', '18:00'),
(18, 2, '07:00', '22:00'), (18, 3, '07:00', '22:00'), (18, 4, '07:00', '22:00'), (18, 5, '07:00', '22:00'), (18, 6, '07:00', '20:00'),
(19, 2, '07:00', '22:00'), (19, 3, '07:00', '22:00'), (19, 4, '07:00', '22:00'), (19, 5, '07:00', '22:00'), (19, 6, '07:00', '20:00'),
(20, 2, '07:00', '22:00'), (20, 3, '07:00', '22:00'), (20, 4, '07:00', '22:00'), (20, 5, '07:00', '22:00'), (20, 6, '07:00', '20:00'),
(21, 2, '07:00', '22:00'), (21, 3, '07:00', '22:00'), (21, 4, '07:00', '22:00'), (21, 5, '07:00', '22:00'), (21, 6, '07:00', '20:00'),
(22, 1, '08:00', '23:00'), (22, 2, '08:00', '23:00'), (22, 3, '08:00', '23:00'), (22, 4, '08:00', '23:00'), (22, 5, '08:00', '23:00'), (22, 6, '08:00', '23:00'), (22, 7, '08:00', '23:00'),
(23, 1, '12:00', '22:00'), (23, 2, '07:00', '22:00'), (23, 3, '07:00', '22:00'), (23, 4, '07:00', '22:00'), (23, 5, '07:00', '22:00'), (23, 6, '07:00', '20:00'), (23, 7, '10:00', '18:00'),
(24, 2, '07:00', '22:00'), (24, 3, '07:00', '22:00'), (24, 4, '07:00', '22:00'), (24, 5, '07:00', '22:00'), (24, 6, '07:00', '20:00'),
(25, 2, '07:00', '22:00'), (25, 3, '07:00', '22:00'), (25, 4, '07:00', '22:00'), (25, 5, '07:00', '22:00'), (25, 6, '07:00', '20:00'),
(26, 2, '07:00', '22:00'), (26, 3, '07:00', '22:00'), (26, 4, '07:00', '22:00'), (26, 5, '07:00', '22:00'), (26, 6, '07:00', '20:00'),
(27, 2, '07:00', '22:00'), (27, 3, '07:00', '22:00'), (27, 4, '07:00', '22:00'), (27, 5, '07:00', '22:00'), (27, 6, '07:00', '20:00'),
(28, 2, '07:00', '22:00'), (28, 3, '07:00', '22:00'), (28, 4, '07:00', '22:00'), (28, 5, '07:00', '22:00'), (28, 6, '07:00', '20:00'),
(29, 2, '07:00', '22:00'), (29, 3, '07:00', '22:00'), (29, 4, '07:00', '22:00'), (29, 5, '07:00', '22:00'), (29, 6, '07:00', '20:00'),
(30, 1, '12:00', '22:00'), (30, 2, '07:00', '22:00'), (30, 3, '07:00', '22:00'), (30, 4, '07:00', '22:00'), (30, 5, '07:00', '22:00'), (30, 6, '07:00', '20:00'), (30, 7, '10:00', '18:00'),
(31, 2, '07:00', '22:00'), (31, 3, '07:00', '22:00'), (31, 4, '07:00', '22:00'), (31, 5, '07:00', '22:00'), (31, 6, '07:00', '20:00'),
(32, 2, '07:00', '22:00'), (32, 3, '07:00', '22:00'), (32, 4, '07:00', '22:00'), (32, 5, '07:00', '22:00'), (32, 6, '07:00', '20:00'),
(33, 2, '08:00', '18:00'), (33, 3, '08:00', '18:00'), (33, 4, '08:00', '18:00'), (33, 5, '08:00', '18:00'), (33, 6, '08:00', '17:00'),
(34, 2, '08:00', '18:00'), (34, 3, '08:00', '18:00'), (34, 4, '08:00', '18:00'), (34, 5, '08:00', '18:00'), (34, 6, '08:00', '17:00'),
(35, 2, '07:00', '22:00'), (35, 3, '07:00', '22:00'), (35, 4, '07:00', '22:00'), (35, 5, '07:00', '22:00'), (35, 6, '07:00', '20:00'),
(36, 2, '07:00', '22:00'), (36, 3, '07:00', '22:00'), (36, 4, '07:00', '22:00'), (36, 5, '07:00', '22:00'), (36, 6, '07:00', '20:00'),
(37, 1, '12:00', '22:00'), (37, 2, '07:00', '22:00'), (37, 3, '07:00', '22:00'), (37, 4, '07:00', '22:00'), (37, 5, '07:00', '22:00'), (37, 6, '07:00', '20:00'), (37, 7, '10:00', '18:00'),
(38, 2, '07:00', '22:00'), (38, 3, '07:00', '22:00'), (38, 4, '07:00', '22:00'), (38, 5, '07:00', '22:00'), (38, 6, '07:00', '20:00'),
(39, 1, '12:00', '22:00'), (39, 2, '07:00', '22:00'), (39, 3, '07:00', '22:00'), (39, 4, '07:00', '22:00'), (39, 5, '07:00', '22:00'), (39, 6, '07:00', '20:00'), (39, 7, '10:00', '18:00'),
(40, 1, '09:00', '17:00'), (40, 2, '09:00', '17:00'), (40, 3, '09:00', '17:00'), (40, 4, '09:00', '17:00'), (40, 5, '09:00', '17:00'), (40, 6, '09:00', '17:00'), (40, 7, '09:00', '17:00'),
(41, 1, '12:00', '22:00'), (41, 2, '07:00', '22:00'), (41, 3, '07:00', '22:00'), (41, 4, '07:00', '22:00'), (41, 5, '07:00', '22:00'), (41, 6, '07:00', '20:00'), (41, 7, '10:00', '18:00'),
(42, 1, '08:00', '23:00'), (42, 2, '08:00', '23:00'), (42, 3, '08:00', '23:00'), (42, 4, '08:00', '23:00'), (42, 5, '08:00', '23:00'), (42, 6, '08:00', '23:00'), (42, 7, '08:00', '23:00'),
(43, 1, '08:00', '23:00'), (43, 2, '08:00', '23:00'), (43, 3, '08:00', '23:00'), (43, 4, '08:00', '23:00'), (43, 5, '08:00', '23:00'), (43, 6, '08:00', '23:00'), (43, 7, '08:00', '23:00'),
(44, 2, '07:00', '22:00'), (44, 3, '07:00', '22:00'), (44, 4, '07:00', '22:00'), (44, 5, '07:00', '22:00'), (44, 6, '07:00', '20:00'),
(45, 2, '07:00', '22:00'), (45, 3, '07:00', '22:00'), (45, 4, '07:00', '22:00'), (45, 5, '07:00', '22:00'), (45, 6, '07:00', '20:00'),
(46, 2, '07:00', '22:00'), (46, 3, '07:00', '22:00'), (46, 4, '07:00', '22:00'), (46, 5, '07:00', '22:00'), (46, 6, '07:00', '20:00'),
(47, 2, '07:00', '22:00'), (47, 3, '07:00', '22:00'), (47, 4, '07:00', '22:00'), (47, 5, '07:00', '22:00'), (47, 6, '07:00', '20:00');

-- from the list of classrooms, floors were dervied from the first digit of the room number
-- 'G' is ground, and 'B' for rooms in the basement (denoted with room number starting with '0')
INSERT INTO Room (building_id, room_number, floor) VALUES
(1, '200', '2'), (1, '401', '4'), (1, '320', '3'), (1, 'RMC', '3'),
(2, 'Dining', '1'),
(3, '305', '3'), (3, '402', '4'), (3, '204', '2'), (3, '206', '2'), (3, '217', '2'), (3, '306', '3'),
(4, '190', '1'), (4, '245', '2'), (4, '247', '2'), (4, '257', '2'), (4, '301', '3'), (4, '390', '3'),
(5, '100', '1'), (5, '101', '1'), (5, '102', '1'), (5, '107', '1'), (5, '108', '1'), (5, 'G004', 'G'),
(5, 'G043', 'G'),
(6, 'Main', '1'),
(7, 'Library', '1'), (7, '105', '1'), (7, '108', '1'), (7, '153', '1'), (7, '158', '1'), (7, '160', '1'),
(8, 'Library', '1'),
(9, 'Reading', '1'),
(10, '265', '2'),
(11, '103', '1'),
(12, '203', '2'), (12, '235', '2'), (12, '310', '3'), (12, '312', '3'), (12, '328', '3'), (12, '330', '3'),
(12, '332', '3'), (12, '334', '3'),
(13, '005', 'B'),
(14, '1110', '1'), (14, '1120', '1'), (14, '2018', '2'), (14, '3018', '3'), (14, '3020', '3'), (14, 'G010', 'G'),
(14, 'G120', 'G'),
(15, '2677', '2'),
(16, '101', '1'), (16, '115', '1'),
(17, '205', '2'), (17, '206', '2'), (17, '305', '3'), (17, '306', '3'),
(18, '104', '1'), (18, '105', '1'),
(19, '100', '1'), (19, '101', '1'), (19, '102', '1'), (19, '103', '1'),
(20, '217', '2'),
(21, '206', '2'), (21, '208', '2'), (21, '215', '2'),
(22, '100', '1'),
(23, '041', 'B'), (23, '141', '1'), (23, '142', '1'), (23, '211', '2'), (23, '241', '2'), (23, '242', '2'),
(24, '171', '1'),
(25, '317', '3'),
(26, '1003', '1'), (26, '1004', '1'), (26, '1009', '1'), (26, '1020', '1'), (26, '4072', '4'), (26, '5024', '5'),
(26, '5060', '5'),
(27, '205', '2'), (27, '206', '2'), (27, '213', '2'), (27, '214', '2'), (27, '215', '2'), (27, '339', '3'),
(27, '341', '3'),
(28, '125', '1'), (28, '130', '1'),
(29, '110', '1'), (29, '111', '1'), (29, '113', '1'), (29, '114', '1'), (29, '116', '1'), (29, '118', '1'),
(29, '122', '1'), (29, '124', '1'), (29, '130', '1'), (29, '134', '1'),
(30, '101', '1'), (30, '141', '1'), (30, '142', '1'), (30, '211', '2'), (30, '241', '2'), (30, '242', '2'),
(31, '027', 'B'), (31, '032', 'B'), (31, '036', 'B'), (31, '038', 'B'), (31, '042', 'B'), (31, '044', 'B'),
(31, '056', 'B'), (31, '058', 'B'), (31, '064', 'B'), (31, '066', 'B'), (31, '068', 'B'), (31, '107', '1'),
(31, '111', '1'), (31, '115', '1'), (31, '132', '1'), (31, '168', '1'), (31, '183', '1'), (31, '187', '1'),
(31, '191', '1'), (31, '207', '2'), (31, '209', '2'), (31, '211', '2'), (31, '232', '2'), (31, '268', '2'),
(31, '283', '2'), (31, '287', '2'), (31, '291', '2'), (31, '303', '3'), (31, '309', '3'), (31, '315', '3'),
(31, '323', '3'), (31, '332', '3'), (31, '338', '3'), (31, '364', '3'), (31, '368', '3'), (31, '383', '3'),
(31, '389', '3'), (31, '395', '3'), (31, '407', '4'), (31, '411', '4'), (31, '415', '4'), (31, '485', '4'),
(31, '489', '4'), (31, '594', '5'),
(32, '001', 'B'), (32, '005', 'B'), (32, '009', 'B'), (32, '011', 'B'), (32, '018', 'B'), (32, '120', '1'),
(33, '109', '1'), (33, '110', '1'),
(34, '102', '1'), (34, '103', '1'), (34, '105', '1'), (34, '108', '1'),
(35, '217', '2'), (35, '218', '2'), (35, '220', '2'), (35, '238', '2'), (35, '242', '2'), (35, '338', '3'),
(36, '112', '1'),
(37, '011', 'B'), (37, '032', 'B'), (37, '130', '1'), (37, '340', '3'),
(38, '123', '1'), (38, '125', '1'), (38, '127', '1'), (38, '137', '1'), (38, '139', '1'), (38, '173', '1'),
(38, '175', '1'), (38, '177', '1'), (38, '179', '1'), (38, 'G004', 'G'), (38, 'G006', 'G'), (38, 'G008', 'G'),
(39, '116', '1'), (39, '118', '1'), (39, '120', '1'), (39, '123', '1'), (39, '221', '2'), (39, '223', '2'),
(39, '225', '2'), (39, '227', '2'), (39, '254', '2'), (39, '256', '2'), (39, '258', '2'), (39, '260', '2'),
(40, '102', '1'), (40, '150', '1'), (40, '152', '1'),
(41, '403', '4'), (41, '410', '4'),
(42, '107', '1'), (42, '109', '1'), (42, '111', '1'), (42, '119', '1'),
(43, '211', '2'),
(44, 'A120', '1'), (44, 'A207', '2'), (44, 'D115', '1'), (44, 'D222', '2'), (44, 'D223', '2'), (44, 'E303', '3'),
(44, 'E304', '3'), (44, 'E316', '3'),
(45, '104', '1'), (45, '110', '1'), (45, '112', '1'), (45, '113', '1'), (45, '115', '1'), (45, '209', '2'),
(46, '101', '1'),
(47, '214', '2'), (47, '238', '2'), (47, '244', '2'), (47, '301', '3'), (47, '325', '3'), (47, '402', '4');

-- spots share one id range across indoor and outdoor (6 is the lawn)
INSERT INTO Indoor_Spot (spot_id, name, building_id, room_number) VALUES
(1, 'Clemons Library', 1, '200'),
(2, 'Newcomb Dining Hall', 2, 'Dining'),
(3, 'Chemistry Building', 3, '305'),
(4, 'Gilmer Hall', 4, '190'),
(5, 'Brown Library', 5, '100'),
(7, 'Clemons Library 320', 1, '320'),
(8, 'Robertson Media Center', 1, 'RMC'),
(9, 'Shannon Library', 6, 'Main'),
(10, 'Fine Arts Library', 7, 'Library'),
(11, 'Music Library', 8, 'Library'),
(12, 'Small Special Collections Reading Room', 9, 'Reading'),
(13, 'Astronomy Building 265', 10, '265'),
(14, 'Brooks Hall 103', 11, '103'),
(15, 'Bryan Hall 203', 12, '203'),
(16, 'Chemical Engineering Building 005', 13, '005'),
(17, 'Claude Moore Nursing Education Building 1110', 14, '1110'),
(18, 'Clinical Department Wing 2677', 15, '2677'),
(19, 'Cocke Hall 101', 16, '101'),
(20, 'School of Data Science 205', 17, '205'),
(21, 'Dell 1 104', 18, '104'),
(22, 'Dell 2 100', 19, '100'),
(23, 'Drama Building 217', 20, '217'),
(24, 'Fayerweather Hall 206', 21, '206'),
(25, 'French House 100', 22, '100'),
(26, 'Gibson Hall 041', 23, '041'),
(27, 'Jesser Hall 171', 24, '171'),
(28, 'Kerchof Hall 317', 25, '317'),
(29, 'McLeod Hall 1003', 26, '1003'),
(30, 'Mechanical Engineering Building 205', 27, '205'),
(31, 'Minor Hall 125', 28, '125'),
(32, 'Monroe Hall 110', 29, '110'),
(33, 'Nau Hall 101', 30, '101'),
(34, 'New Cabell Hall 027', 31, '027'),
(35, 'Olsson Hall 001', 32, '001'),
(36, 'Pavilion V 109', 33, '109'),
(37, 'Pavilion VIII 102', 34, '102'),
(38, 'Physics Building 217', 35, '217'),
(39, 'Randall Hall 112', 36, '112'),
(40, 'Rice Hall 011', 37, '011'),
(41, 'Ridley Hall 123', 38, '123'),
(42, 'Robertson Hall 116', 39, '116'),
(43, 'Rotunda 102', 40, '102'),
(44, 'Rouss Hall 403', 41, '403'),
(45, 'Shannon House 107', 42, '107'),
(46, 'Shea House 211', 43, '211'),
(47, 'Thornton Hall A120', 44, 'A120'),
(48, 'Warner Hall 104', 45, '104'),
(49, 'Wilsdorf Hall 101', 46, '101'),
(50, 'Wilson Hall 214', 47, '214'),
(51, 'Clark Hall G004', 5, 'G004'),
(52, 'New Cabell Hall 115', 31, '115'),
(53, 'Robertson Hall 221', 39, '221'),
(54, 'Thornton Hall E316', 44, 'E316'),
(55, 'Rice Hall 130', 37, '130'),
(56, 'Monroe Hall 134', 29, '134');

INSERT INTO Outdoor_Spot (spot_id, name, latitude, longitude) VALUES
(6, 'The Lawn', 38.035500, -78.503400),
(57, 'Field behind Contemplative Commons', 38.035945, -78.509736),
(58, 'Field outside Nau Hall', 38.031552, -78.505008),
(59, 'Thorton Courtyard Tables', 38.033540, -78.509507);

-- reviews. created_at is set relative to now so "latest reviews" looks fresh
INSERT INTO Review (review_id, username, spot_id, wifi_score, outlet_score, comfort_score,
                    quietness_score, spaciousness_score, text_body, created_at) VALUES
(1, 'ahoosman', 3, 4, 3, 5, 3, 4,
 'This is a classroom that is free for student use after 5 on the weekdays, and it requires key card access on the weekends and after 8 pm. There are a lot of tables, so you can work with big groups, but there aren''t a lot of outlets :/',
 NOW() - INTERVAL 3 DAY),
(2, 'ahoosman', 1, 5, 4, 4, 5, 3,
 'A quiet place to focus between classes. Reliable Wi-Fi and outlets near most desks.',
 NOW() - INTERVAL 5 DAY),
(3, 'jonhaolam', 4, 4, 5, 3, 3, 4,
 'Lighting is a bit abrasive, but there are plenty of outlets!',
 NOW() - INTERVAL 2 MINUTE),
(4, 'cav_man', 2, 3, 2, 2, 1, 2,
 'Everyone is talking and eating food all the time, not a good place to focus.',
 NOW() - INTERVAL 50 MINUTE),
(5, 'jonhaolam', 5, 5, 5, 5, 5, 5,
 'Quiet atmosphere, and you can get ice cream nearby!',
 NOW() - INTERVAL 2 HOUR),
(6, 'cav_man', 1, 5, 4, 5, 5, 4,
 'Fourth floor is silent and has great views.',
 NOW() - INTERVAL 1 DAY),
(7, 'jonhaolam', 6, 1, 0, 3, 3, 5,
 'Beautiful on a nice day, but no outlets and spotty wifi.',
 NOW() - INTERVAL 6 HOUR);

-- comment_num is filled in by trg_comment_number
INSERT INTO Comment (review_id, username, text_body) VALUES
(1, 'jonhaolam', 'I disagree with this review, the lighting in the room is so bad, it feels like I''m in a hospital. Also half the outlets don''t even work.');

-- photo files would live in a cloud storage bucket; these are just paths
INSERT INTO Photo (review_id, filepath) VALUES
(1, 'reviews/1/IMG_7847.png'),
(1, 'reviews/1/IMG_7848.png'),
(1, 'reviews/1/IMG_7849.png');

-- nobody endorses their own review or comment
INSERT INTO Review_Endorsement (username, review_id, is_positive) VALUES
('jonhaolam', 1, FALSE),
('cav_man', 1, FALSE),
('ahoosman', 5, TRUE),
('cav_man', 5, TRUE),
('ahoosman', 6, TRUE),
('jonhaolam', 4, TRUE);

INSERT INTO Comment_Endorsement (username, review_id, comment_num, is_positive) VALUES
('cav_man', 1, 1, TRUE),
('ahoosman', 1, 1, FALSE);


-- queries to retrieve data

-- home page map pins: every spot with its coordinates
SELECT spot_id, name, spot_type, latitude, longitude
FROM All_Spots;

-- top-rated spots: average rating per spot, top 10
SELECT s.spot_id, s.name, s.spot_type,
       ROUND(AVG((r.wifi_score + r.outlet_score + r.comfort_score
                  + r.quietness_score + r.spaciousness_score) / 5), 2) AS avg_rating,
       COUNT(r.review_id) AS num_reviews
FROM All_Spots s
JOIN Review r ON s.spot_id = r.spot_id
GROUP BY s.spot_id, s.name, s.spot_type
ORDER BY avg_rating DESC
LIMIT 10;

-- grab the 20 most recent reviews
SELECT r.review_id, r.username, s.name AS spot_name, r.text_body, r.created_at
FROM Review r
JOIN All_Spots s ON r.spot_id = s.spot_id
ORDER BY r.created_at DESC
LIMIT 20;

-- for the list view, show every spot with its rating, sorted by name
-- left join keeps spots that have no reviews yet
SELECT s.spot_id, s.name, s.spot_type, s.building_name, s.room_number,
       ROUND(AVG((r.wifi_score + r.outlet_score + r.comfort_score
                  + r.quietness_score + r.spaciousness_score) / 5), 2) AS avg_rating,
       COUNT(r.review_id) AS num_reviews
FROM All_Spots s
LEFT JOIN Review r ON s.spot_id = r.spot_id
GROUP BY s.spot_id, s.name, s.spot_type, s.building_name, s.room_number
ORDER BY s.name;

-- search bar query for spots whose name or building contains the search text
SELECT spot_id, name, spot_type, building_name, room_number
FROM All_Spots
WHERE name LIKE '%clemons%'
   OR building_name LIKE '%clemons%';

-- filter for spots meeting minimum average scores (values come from sliders with search bar)
SELECT s.spot_id, s.name,
       ROUND(AVG(r.wifi_score), 2)      AS avg_wifi_score,
       ROUND(AVG(r.outlet_score), 2)    AS avg_outlet_score,
       ROUND(AVG(r.quietness_score), 2) AS avg_quiet_score
FROM All_Spots s
JOIN Review r ON s.spot_id = r.spot_id
GROUP BY s.spot_id, s.name
HAVING AVG(r.wifi_score) >= 4
   AND AVG(r.outlet_score) >= 2
   AND AVG(r.quietness_score) >= 3;

-- filter for indoor spots that are currently open 
-- second condition handles buildings that close after midnight
SELECT s.spot_id, s.name, s.building_name, h.open_time, h.close_time
FROM All_Spots s
JOIN Building_Hours h ON s.building_id = h.building_id
WHERE h.day_of_week = DAYOFWEEK(CURDATE())
  AND (
        (h.open_time < h.close_time AND CURTIME() BETWEEN h.open_time AND h.close_time)
     OR (h.open_time > h.close_time AND (CURTIME() >= h.open_time OR CURTIME() <= h.close_time))
      );

-- detail page for one spot
SELECT * FROM All_Spots WHERE spot_id = 1;

-- average scores, overall rating and review count for one spot
SELECT ROUND(AVG(wifi_score), 2)         AS avg_wifi_score,
       ROUND(AVG(outlet_score), 2)       AS avg_outlet_score,
       ROUND(AVG(comfort_score), 2)      AS avg_comfort_score,
       ROUND(AVG(quietness_score), 2)    AS avg_quiet_score,
       ROUND(AVG(spaciousness_score), 2) AS avg_spaciousness_score,
       ROUND(AVG((wifi_score + outlet_score + comfort_score
                  + quietness_score + spaciousness_score) / 5), 2) AS avg_rating,
       COUNT(*)                          AS num_reviews
FROM Review
WHERE spot_id = 1;

-- weekly hours for an indoor spot's building
SELECT h.day_of_week, h.open_time, h.close_time
FROM Building_Hours h
JOIN Indoor_Spot i ON h.building_id = i.building_id
WHERE i.spot_id = 1
ORDER BY h.day_of_week;

-- reviews for a spot with overall rating and thumbs up/down counts
-- left join keeps reviews with no endorsements (counts of 0)
SELECT r.review_id, r.username,
       r.wifi_score, r.outlet_score, r.comfort_score, r.quietness_score, r.spaciousness_score,
       ROUND((r.wifi_score + r.outlet_score + r.comfort_score
              + r.quietness_score + r.spaciousness_score) / 5, 2) AS overall_rating,
       r.text_body, r.created_at,
       SUM(CASE WHEN e.is_positive = TRUE  THEN 1 ELSE 0 END) AS num_positive_endorsements,
       SUM(CASE WHEN e.is_positive = FALSE THEN 1 ELSE 0 END) AS num_negative_endorsements
FROM Review r
LEFT JOIN Review_Endorsement e ON r.review_id = e.review_id
WHERE r.spot_id = 1
GROUP BY r.review_id
ORDER BY r.created_at DESC;

-- every photo across all of the spot's reviews
SELECT p.photo_id, p.filepath, p.review_id
FROM Photo p
JOIN Review r ON p.review_id = r.review_id
WHERE r.spot_id = 1;

-- photos for a single review
SELECT photo_id, filepath
FROM Photo
WHERE review_id = 1;

-- comments on a review, in posted order, with thumbs up/down counts
SELECT c.comment_num, c.username, c.text_body, c.created_at,
       SUM(CASE WHEN e.is_positive = TRUE  THEN 1 ELSE 0 END) AS num_positive_endorsements,
       SUM(CASE WHEN e.is_positive = FALSE THEN 1 ELSE 0 END) AS num_negative_endorsements
FROM Comment c
LEFT JOIN Comment_Endorsement e
       ON c.review_id = e.review_id AND c.comment_num = e.comment_num
WHERE c.review_id = 1
GROUP BY c.review_id, c.comment_num
ORDER BY c.comment_num;

-- get the logged-in user's current reaction to a review (no row = no reaction)
SELECT is_positive
FROM Review_Endorsement
WHERE username = 'abc123' AND review_id = 1;

-- for the profile page, get user info
SELECT username, first_name, last_name, email, graduation_year, student_status
FROM User
WHERE username = 'abc123';

-- get all reviews written by a user, newest first for the my reviews page
SELECT r.review_id, s.name AS spot_name, r.text_body, r.created_at,
       ROUND((r.wifi_score + r.outlet_score + r.comfort_score
              + r.quietness_score + r.spaciousness_score) / 5, 2) AS overall_rating
FROM Review r
JOIN All_Spots s ON r.spot_id = s.spot_id
WHERE r.username = 'abc123'
ORDER BY r.created_at DESC;

-- when selecting a building from the dropdown, get all buildings
SELECT building_id, name
FROM Building
ORDER BY name;

-- select from all rooms in the chosen building
SELECT room_number, floor
FROM Room
WHERE building_id = 1
ORDER BY floor, room_number;

-- building full address
SELECT b.name, b.street, z.city, z.state, b.zip_code
FROM Building b
JOIN Zip_Code z ON b.zip_code = z.zip_code
WHERE b.building_id = 1;


-- queries to add data

-- create a new user
INSERT INTO User (username, first_name, last_name, email, password, graduation_year, student_status)
VALUES ('abc123', 'John', 'Doe', 'abc123@virginia.edu', '$2b$12$examplehash', 2029, 'Undergraduate');

-- add a zip code
INSERT INTO Zip_Code (zip_code, city, state)
VALUES ('22901', 'Charlottesville', 'VA');

-- add a building (building_id is auto-generated)
INSERT INTO Building (name, street, zip_code, latitude, longitude)
VALUES ('Law Library', '580 Massie Rd', '22903', 38.053300, -78.511000);

-- add a building's hours for one day (1 = sunday)
INSERT INTO Building_Hours (building_id, day_of_week, open_time, close_time)
VALUES (3, 1, '12:00', '18:00');

-- add a room to a building
INSERT INTO Room (building_id, room_number, floor)
VALUES (1, '420', '4');

-- add study spots. both spot tables share one range of ids, so the app first gets the next free id with:
--   SELECT MAX(spot_id) + 1 FROM All_Spots;
-- and then inserts with that id (100 and 101 are examples)
INSERT INTO Indoor_Spot (spot_id, name, building_id, room_number)
VALUES (100, 'Clemons 4th Floor Carrels', 1, '401');

INSERT INTO Outdoor_Spot (spot_id, name, latitude, longitude)
VALUES (101, 'Field next to Culbreth Theater', 38.039568, -78.503640);

-- add a review (review_id is auto-generated; it's 8 after the seed data)
INSERT INTO Review (username, spot_id, wifi_score, outlet_score, comfort_score,
                    quietness_score, spaciousness_score, text_body)
VALUES ('abc123', 100, 4, 5, 4, 2, 3, 'Lots of outlets, a bit noisy around lunch.');

-- add a photo to a review (after being uploaded to bucket)
INSERT INTO Photo (review_id, filepath)
VALUES (8, 'reviews/8/photo-1.jpg');

-- add a comment (comment_num is set by trg_comment_number)
INSERT INTO Comment (review_id, username, text_body)
VALUES (8, 'abc123', 'Thanks for the outlet tip!');

-- thumbs up a review
INSERT INTO Review_Endorsement (username, review_id, is_positive)
VALUES ('abc123', 1, TRUE);

-- thumbs down a comment
INSERT INTO Comment_Endorsement (username, review_id, comment_num, is_positive)
VALUES ('abc123', 1, 1, FALSE);


-- queries to update data

-- edit a review's scores and text
UPDATE Review
SET wifi_score = 5, outlet_score = 4, comfort_score = 4,
    quietness_score = 3, spaciousness_score = 3,
    text_body = 'Lots of outlets. Quieter in the mornings.'
WHERE review_id = 8 AND username = 'abc123';

-- edit a comment
UPDATE Comment
SET text_body = 'Thanks for the outlet tip! Found them right away.'
WHERE review_id = 8 AND comment_num = 1 AND username = 'abc123';

-- change a reaction on a review, such as thumbs up to thumbs down
UPDATE Review_Endorsement
SET is_positive = FALSE
WHERE username = 'abc123' AND review_id = 1;

-- change reaction on a comment
UPDATE Comment_Endorsement
SET is_positive = TRUE
WHERE username = 'abc123' AND review_id = 1 AND comment_num = 1;

-- update account info on profile page
UPDATE User
SET first_name = 'Johnny', graduation_year = 2028
WHERE username = 'abc123';

-- change a building's hours for one day (6 = friday)
UPDATE Building_Hours
SET open_time = '09:00', close_time = '21:00'
WHERE building_id = 1 AND day_of_week = 6;

-- rename a study spot
UPDATE Indoor_Spot
SET name = 'Clemons 3rd Floor Silent Study'
WHERE spot_id = 1;


-- queries to delete data

-- remove a single photo from a review (also delete from bucket)
DELETE FROM Photo
WHERE photo_id = 4;

-- remove a reaction from a review
DELETE FROM Review_Endorsement
WHERE username = 'abc123' AND review_id = 1;

-- remove a reaction from a comment
DELETE FROM Comment_Endorsement
WHERE username = 'abc123' AND review_id = 1 AND comment_num = 1;

-- delete your own comment, and all endorsements are removed from cascade
DELETE FROM Comment
WHERE review_id = 8 AND comment_num = 1 AND username = 'abc123';

-- for the my reviews page, delete your own review
-- this will cascade to its comments, photos and endorsements, endorsements on comments, etc.
DELETE FROM Review
WHERE review_id = 8 AND username = 'abc123';

-- remove a building's hours for one day (maybe they closed)
DELETE FROM Building_Hours
WHERE building_id = 1 AND day_of_week = 6;

-- delete a study spot
DELETE FROM Review WHERE spot_id = 101;
DELETE FROM Outdoor_Spot WHERE spot_id = 101;

-- delete an account (cascades to the user's reviews, comments and reactions)
DELETE FROM User
WHERE username = 'abc123';