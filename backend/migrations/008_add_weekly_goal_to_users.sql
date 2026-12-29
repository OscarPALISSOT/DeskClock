-- Migration: 008_add_weekly_goal_to_users
-- Direction: up

ALTER TABLE users
  ADD COLUMN weekly_goal INTEGER
  CHECK (weekly_goal > 0 AND weekly_goal <= 10080);

COMMENT ON COLUMN users.weekly_goal IS 'Weekly work goal in minutes. NULL means no goal set.';

-- Direction: down
-- ALTER TABLE users DROP COLUMN weekly_goal;