-- this file specifies all the roles, privileges, and users of our database to enforce database-level security
-- it is meant to be run after applying our schema.sql file and before the seed.sql file
-- schema.sql --> security.sql --> seed.sql
--
-- all of our accounts were created in the GCP console:
--   root      admin account, has cloudsqlsuperuser and is only used for administration
--   andrey    developer account
--   jonathan  developer account
--   hoos_app  the fastapi backend account. every request made from our backend only reaches the database
--             through the app as this user
-- 
-- for our project, we opted for role-based access control (RBAC) because our accounts fall into a few fixed job types (developer, application, auditor), and
-- if we wanted to pivot (ex. getting a new teammate/developer), we already have pre-defined roles to assign to them

USE `studyspot-db`;

CREATE ROLE IF NOT EXISTS 'developer', 'app', 'readonly';

-- start fresh in case there were existing privileges
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'developer', 'app', 'readonly';


-- developers get full control of this one database and no grant option (unlike in discretionary access control) to give others privileges
GRANT ALL PRIVILEGES ON `studyspot-db`.* TO 'developer';


-- read only for people who might need access for auditing or logging purposes, just precautionary
GRANT SELECT ON `studyspot-db`.* TO 'readonly';


-- the application role enforces principle of least privilege --> only provide access to commands/data the backend requires to run
-- no create, drop, alter, or grant on anything

-- lookup data is maintained by developers; the app only reads it
GRANT SELECT ON `studyspot-db`.Zip_Code       TO 'app';
GRANT SELECT ON `studyspot-db`.Building       TO 'app';
GRANT SELECT ON `studyspot-db`.Building_Hours TO 'app';
GRANT SELECT ON `studyspot-db`.Room           TO 'app';
GRANT SELECT ON `studyspot-db`.All_Spots      TO 'app';

-- creating a review can add a new spot: an indoor spot by picking a building and room,
-- or an outdoor spot by dropping a pin on the map spots are never edited or deleted by users
GRANT SELECT, INSERT ON `studyspot-db`.Indoor_Spot  TO 'app';
GRANT SELECT, INSERT ON `studyspot-db`.Outdoor_Spot TO 'app';

-- user-generated content: users create, edit, and delete their own
GRANT SELECT, INSERT, UPDATE, DELETE ON `studyspot-db`.Review              TO 'app';
GRANT SELECT, INSERT, UPDATE, DELETE ON `studyspot-db`.Comment             TO 'app';
GRANT SELECT, INSERT, UPDATE, DELETE ON `studyspot-db`.Review_Endorsement  TO 'app';
GRANT SELECT, INSERT, UPDATE, DELETE ON `studyspot-db`.Comment_Endorsement TO 'app';

-- photos are added or removed but shouldn't be edited
GRANT SELECT, INSERT, DELETE ON `studyspot-db`.Photo TO 'app';

-- user accounts, using column-level privileges:
-- the app can never read the password column, and can only edit profile fields
-- (not username or email, which identify the account)
GRANT SELECT (username, first_name, last_name, email, graduation_year, student_status)
    ON `studyspot-db`.User TO 'app';
GRANT INSERT, DELETE ON `studyspot-db`.User TO 'app';
GRANT UPDATE (first_name, last_name, graduation_year, student_status)
    ON `studyspot-db`.User TO 'app';


-- give each account its role
GRANT 'developer' TO 'andrey'@'%', 'jonathan'@'%';
GRANT 'app'       TO 'hoos_app'@'%';

REVOKE IF EXISTS 'cloudsqlsuperuser'@'%' FROM 'andrey'@'%', 'jonathan'@'%', 'hoos_app'@'%';

-- roles are only active once set as a default role
SET DEFAULT ROLE 'developer' TO 'andrey'@'%', 'jonathan'@'%';
SET DEFAULT ROLE 'app'       TO 'hoos_app'@'%';


-- uncomment to view privileges/check result
-- SHOW GRANTS FOR 'app';
-- SHOW GRANTS FOR 'developer';
-- SHOW GRANTS FOR 'andrey'@'%';
-- SHOW GRANTS FOR 'jonathan'@'%';
-- SHOW GRANTS FOR 'hoos_app'@'%';
