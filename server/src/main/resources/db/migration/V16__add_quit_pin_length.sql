-- How many digits the Quit PIN has, so the app can check it the moment the last digit is typed.
-- Existing PINs start as NULL and fill in on their next correct unlock.
ALTER TABLE quit_vaults ADD COLUMN pin_length SMALLINT NULL;
