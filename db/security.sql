-- this file specifies all the roles, privileges, and users of our database to enforce database-level security
-- it is meant to be run after applying our schema.sql file and before the seed.sql file
-- schema.sql --> security.sql --> seed.sql
--
-- our accounts:
--   root      admin account, has cloudsqlsuperuser and is only used for administration
--   andrey    developer account (created in the GCP console)
--   jonathan  developer account (created in the GCP console)
--   hoos_app  fastapi backend account funnels every request to the db as this user;
--             it was created below with sql instead of the console because every console-made user was automatically given cloudsqlsuperuser
--
-- cloud sql studio was giving us a hard time running this as root, so run as either andrey or jonathan
--
-- for our project, we opted for role-based access control (RBAC) because our accounts fall into a few fixed job types (developer, application, auditor), and
-- if we wanted to pivot (ex. getting a new teammate/developer), we already have pre-defined roles to assign to them

USE `studyspot-db`;

-- turn on every role we've been granted (including cloudsqlsuperuser) for this session so we have the privileges to create roles and users
SET ROLE ALL;

-- start fresh: dropping and recreating the roles clears any old privileges
DROP ROLE IF EXISTS 'developer', 'app', 'readonly';
CREATE ROLE 'developer', 'app', 'readonly';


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
GRANT SELECT, INSERT ON `studyspot-db`.Room TO 'app';   -- insert: users can add a room that has no reviews yet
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


-- the app account is created here with sql so it starts with no privileges at all
-- and only ever gets the app role (no cloudsqlsuperuser)

-- 'PASSWORD' needs to be changed and is a placeholder for an actual password for this user
CREATE USER IF NOT EXISTS 'hoos_app'@'%' IDENTIFIED BY 'PASSWORD';

-- give each account its role
GRANT 'developer' TO 'andrey'@'%', 'jonathan'@'%';
GRANT 'app'       TO 'hoos_app'@'%';

-- roles are only active once set as a default role
-- developers keep all their roles active (developer + cloudsqlsuperuser) since they also administer
-- the database. setting only 'developer' here would switch off their admin privileges at login
SET DEFAULT ROLE ALL   TO 'andrey'@'%', 'jonathan'@'%';
SET DEFAULT ROLE 'app' TO 'hoos_app'@'%';


-- to check the result, log in as hoos_app and run:
--   SHOW GRANTS;                 -- should list only USAGE and the app role
--   SELECT password FROM User;   -- should be denied (column-level privilege)
-- (SHOW GRANTS FOR another account doesn't work on cloud sql, since it reads the locked mysql.user table)
