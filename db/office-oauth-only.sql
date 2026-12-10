CREATE TABLE IF NOT EXISTS office_gmail_oauth_state (
  state_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  session_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  KEY ix_office_oauth_expiry (expires_at),
  KEY ix_office_oauth_session (session_hash)
);
CREATE TABLE IF NOT EXISTS office_gmail_grant (
  id TINYINT UNSIGNED PRIMARY KEY,
  encrypted_refresh_token TEXT NOT NULL,
  authorized_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
