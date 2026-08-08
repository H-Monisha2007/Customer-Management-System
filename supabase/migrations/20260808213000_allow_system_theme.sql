/*
# Migration: Support system theme in user_settings

## Changes:
1. Update check constraint on user_settings.theme to allow ('light', 'dark', 'system').
*/

ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS user_settings_theme_check;

ALTER TABLE user_settings ADD CONSTRAINT user_settings_theme_check 
  CHECK (theme IN ('light', 'dark', 'system'));
