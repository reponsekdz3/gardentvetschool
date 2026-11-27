-- Garden Link (Garden TSS Ngoma) Complete PostgreSQL Schema for Supabase
-- Run in Supabase SQL Editor and configure SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in Secrets.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS user_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('representer','adviser','dos','dod','teacher','parent','student','accountant','canteen','patron','matron')),
  phone_number TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active','suspended','inactive')),
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL UNIQUE,
  secondary_phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  relationship TEXT NOT NULL DEFAULT 'Guardian',
  national_id TEXT NOT NULL,
  home_district TEXT NOT NULL DEFAULT 'Ngoma',
  home_sector TEXT NOT NULL,
  home_cell TEXT NOT NULL,
  home_village TEXT NOT NULL,
  passcode_hash TEXT NOT NULL,
  passcode_salt TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_no TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Male','Female','Unspecified')),
  date_of_birth DATE,
  email TEXT NOT NULL UNIQUE,
  trade TEXT NOT NULL CHECK (trade IN ('Software Development', 'Building and Construction', 'Automobile Technology')),
  level_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  student_status TEXT NOT NULL DEFAULT 'active',
  dormitory TEXT NOT NULL,
  parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE RESTRICT,
  conduct_score INTEGER NOT NULL DEFAULT 100 CHECK (conduct_score >= 0 AND conduct_score <= 100),
  fee_payable INTEGER NOT NULL DEFAULT 0,
  fee_paid INTEGER NOT NULL DEFAULT 0,
  fee_adjustments INTEGER NOT NULL DEFAULT 0,
  fee_balance INTEGER NOT NULL DEFAULT 0 CHECK (fee_balance >= 0),
  fee_status TEXT NOT NULL DEFAULT 'cleared' CHECK (fee_status IN ('cleared', 'partial', 'owing', 'exempted')),
  campus_status TEXT NOT NULL DEFAULT 'on_campus' CHECK (campus_status IN ('on_campus', 'off_campus', 'overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_no TEXT NOT NULL UNIQUE,
  receipt_no TEXT NOT NULL UNIQUE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL,
  payment_date DATE NOT NULL,
  academic_year TEXT NOT NULL,
  term_name TEXT NOT NULL,
  recorded_by_name TEXT NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_date DATE NOT NULL,
  class_id TEXT NOT NULL,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent')),
  marked_by_name TEXT NOT NULL,
  submitted BOOLEAN NOT NULL DEFAULT FALSE,
  correction_reason TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_code TEXT NOT NULL UNIQUE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  destination TEXT NOT NULL,
  reason TEXT NOT NULL,
  departure_at TIMESTAMPTZ NOT NULL,
  expected_return_at TIMESTAMPTZ NOT NULL,
  actual_return_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by_name TEXT,
  reviewed_by_role TEXT,
  patron_note TEXT,
  sms_notified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS discipline_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  points_delta INTEGER NOT NULL,
  score_before INTEGER NOT NULL,
  score_after INTEGER NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  warning_issued TEXT NOT NULL DEFAULT '',
  follow_up_required TEXT NOT NULL DEFAULT '',
  case_status TEXT NOT NULL DEFAULT 'open',
  description TEXT NOT NULL,
  action_taken TEXT NOT NULL,
  recorded_by_name TEXT NOT NULL,
  recorded_by_role TEXT NOT NULL,
  parent_sms_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS welfare_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  intervention TEXT NOT NULL,
  follow_up_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  confidential_to_welfare BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canteen_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 10,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canteen_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_no TEXT NOT NULL UNIQUE,
  product_id UUID NOT NULL REFERENCES canteen_products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  sold_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sms_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  parent_id UUID REFERENCES parents(id) ON DELETE SET NULL,
  recipient_phone TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'AfricasTalking',
  provider_message_id TEXT,
  delivery_status TEXT NOT NULL,
  cost TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
