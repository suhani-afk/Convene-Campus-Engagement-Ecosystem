-- Create the three explicitly requested walkthrough accounts.
-- Only salted Argon2id hashes are stored; plaintext credentials are not committed.
DO $$
DECLARE
  campus_id TEXT;
  approved_org_id TEXT;
BEGIN
  SELECT id INTO campus_id FROM colleges ORDER BY is_demo ASC, name LIMIT 1;
  SELECT id INTO approved_org_id FROM organizations WHERE is_approved=1 ORDER BY name LIMIT 1;

  INSERT INTO users(id,email,display_name,college_id,is_demo)
  VALUES ('e218d0b9-4576-409a-81f3-7b6c75c83c6b','student@walkthrough.invalid','Suhani',campus_id,0)
  ON CONFLICT (email) DO UPDATE SET display_name=EXCLUDED.display_name, college_id=EXCLUDED.college_id, is_demo=0;

  INSERT INTO auth_users(id,profile_id,email,password_hash,email_verified,status)
  VALUES ('2160b777-e2cf-42f6-8898-473783831bdc',(SELECT id FROM users WHERE LOWER(email)=LOWER('student@walkthrough.invalid')),'student@walkthrough.invalid','$argon2id$v=19$m=19456,t=2,p=1$E+uFsrfhiy/OYiMeAD7fbQ$nI0HEQ+jMiQrTro4FFuN6WMX+zME67luerTwmXALLsY',to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'active')
  ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash,email_verified=EXCLUDED.email_verified,status='active',session_version=auth_users.session_version+1;
  INSERT INTO user_roles(user_id,role) SELECT id,'student' FROM users WHERE LOWER(email)=LOWER('student@walkthrough.invalid') ON CONFLICT DO NOTHING;
  INSERT INTO notification_preferences(user_id,in_app,email_enabled) SELECT id,1,0 FROM users WHERE LOWER(email)=LOWER('student@walkthrough.invalid') ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO users(id,email,display_name,college_id,is_demo)
  VALUES ('259f416c-ecdb-47d5-aa8c-0af0016b3179','organizer@walkthrough.invalid','Aarav Mehta',campus_id,0)
  ON CONFLICT (email) DO UPDATE SET display_name=EXCLUDED.display_name, college_id=EXCLUDED.college_id, is_demo=0;

  INSERT INTO auth_users(id,profile_id,email,password_hash,email_verified,status)
  VALUES ('dcb68123-af06-4049-b63b-8d442bea2759',(SELECT id FROM users WHERE LOWER(email)=LOWER('organizer@walkthrough.invalid')),'organizer@walkthrough.invalid','$argon2id$v=19$m=19456,t=2,p=1$N5BNQ2liSccCDChHHDzoJw$9RE6kPu+mv/31P0IooejCZRAzYnA/bKtecj94CR61qA',to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'active')
  ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash,email_verified=EXCLUDED.email_verified,status='active',session_version=auth_users.session_version+1;
  INSERT INTO user_roles(user_id,role) SELECT id,'student' FROM users WHERE LOWER(email)=LOWER('organizer@walkthrough.invalid') ON CONFLICT DO NOTHING;
  INSERT INTO user_roles(user_id,role) SELECT id,'organizer' FROM users WHERE LOWER(email)=LOWER('organizer@walkthrough.invalid') ON CONFLICT DO NOTHING;
  INSERT INTO notification_preferences(user_id,in_app,email_enabled) SELECT id,1,0 FROM users WHERE LOWER(email)=LOWER('organizer@walkthrough.invalid') ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO users(id,email,display_name,college_id,is_demo)
  VALUES ('180cfa8f-a8a0-44ef-8d20-38e49b2cddb4','administrator@walkthrough.invalid','Nina Kapoor',campus_id,0)
  ON CONFLICT (email) DO UPDATE SET display_name=EXCLUDED.display_name, college_id=EXCLUDED.college_id, is_demo=0;

  INSERT INTO auth_users(id,profile_id,email,password_hash,email_verified,status)
  VALUES ('554f8755-1ccd-4337-ae2d-550a51a967e8',(SELECT id FROM users WHERE LOWER(email)=LOWER('administrator@walkthrough.invalid')),'administrator@walkthrough.invalid','$argon2id$v=19$m=19456,t=2,p=1$7DbF4NYap4jpns0Aai/MlQ$ZWZOec/KtKikVBEeNPG84IYhGfI6pUbkGMph2NRWT0g',to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'active')
  ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash,email_verified=EXCLUDED.email_verified,status='active',session_version=auth_users.session_version+1;
  INSERT INTO user_roles(user_id,role) SELECT id,'student' FROM users WHERE LOWER(email)=LOWER('administrator@walkthrough.invalid') ON CONFLICT DO NOTHING;
  INSERT INTO user_roles(user_id,role) SELECT id,'admin' FROM users WHERE LOWER(email)=LOWER('administrator@walkthrough.invalid') ON CONFLICT DO NOTHING;
  INSERT INTO notification_preferences(user_id,in_app,email_enabled) SELECT id,1,0 FROM users WHERE LOWER(email)=LOWER('administrator@walkthrough.invalid') ON CONFLICT (user_id) DO NOTHING;

  IF approved_org_id IS NOT NULL THEN
    INSERT INTO organization_members(id,organization_id,user_id,role)
    SELECT '4ee77ac5-7074-43f4-b2e0-9f1d64de33ef', approved_org_id, id, 'owner' FROM users WHERE LOWER(email)=LOWER('organizer@walkthrough.invalid')
    ON CONFLICT (organization_id,user_id) DO UPDATE SET role='owner';
  END IF;
END $$;
