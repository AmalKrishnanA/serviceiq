-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Dealerships
CREATE TABLE dealerships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  city VARCHAR(100),
  brand VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Users (advisors, managers, admins)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dealership_id UUID REFERENCES dealerships(id),
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'advisor', -- advisor | manager | admin
  created_at TIMESTAMP DEFAULT NOW()
);

-- Vehicles
CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration VARCHAR(20) UNIQUE NOT NULL,
  make VARCHAR(50),
  model VARCHAR(50),
  variant VARCHAR(50),
  year INT,
  engine VARCHAR(50),
  mileage INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Service jobs
CREATE TABLE service_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES vehicles(id) NOT NULL,
  dealership_id UUID REFERENCES dealerships(id),
  job_type VARCHAR(100) NOT NULL,
  mileage_at_service INT,
  advisor_id UUID REFERENCES users(id),
  status VARCHAR(30) NOT NULL DEFAULT 'open', -- open | pdi_ready | pdi_in_progress | signed_off
  advisor_notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  signed_off_at TIMESTAMP
);

-- Vehicle service history log (separate from active jobs — for historical context fed to AI)
CREATE TABLE service_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES vehicles(id) NOT NULL,
  date DATE NOT NULL,
  mileage_at_service INT,
  job_type VARCHAR(100),
  parts_replaced TEXT[],
  notes TEXT,
  source_job_id UUID REFERENCES service_jobs(id)
);

-- Diagnostic trouble codes
CREATE TABLE dtcs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES vehicles(id) NOT NULL,
  code VARCHAR(20) NOT NULL,
  description TEXT,
  status VARCHAR(20) DEFAULT 'active', -- active | cleared
  cleared_date DATE,
  recorded_at TIMESTAMP DEFAULT NOW()
);

-- Technical service bulletins (model-level, not vehicle-specific)
CREATE TABLE tsbs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tsb_id VARCHAR(50) UNIQUE NOT NULL,
  make VARCHAR(50),
  model VARCHAR(50),
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- AI-generated checklists
CREATE TABLE checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES service_jobs(id) NOT NULL,
  generated_at TIMESTAMP DEFAULT NOW(),
  model_used VARCHAR(100),
  vehicle_summary TEXT,
  raw_ai_response JSONB
);

-- Checklist items
CREATE TABLE checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id UUID REFERENCES checklists(id) NOT NULL,
  category VARCHAR(20) NOT NULL, -- critical | predictive | routine
  priority_score INT,
  check_title VARCHAR(200),
  reasoning TEXT,
  estimated_minutes INT,
  pass_fail_required BOOLEAN DEFAULT FALSE,
  status VARCHAR(20) DEFAULT 'pending', -- pending | pass | fail | flagged
  advisor_note TEXT,
  photo_url TEXT,
  completed_at TIMESTAMP
);

-- Sign-offs
CREATE TABLE signoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES service_jobs(id) NOT NULL,
  advisor_id UUID REFERENCES users(id),
  signed_at TIMESTAMP DEFAULT NOW(),
  signature_data TEXT,
  pdf_url TEXT,
  whatsapp_sent BOOLEAN DEFAULT FALSE,
  flags_for_customer JSONB
);

-- Indexes for hot query paths
CREATE INDEX idx_service_jobs_dealership_date ON service_jobs (dealership_id, created_at);
CREATE INDEX idx_service_jobs_vehicle ON service_jobs (vehicle_id);
CREATE INDEX idx_service_history_vehicle ON service_history (vehicle_id);
CREATE INDEX idx_checklist_items_checklist ON checklist_items (checklist_id);
CREATE INDEX idx_dtcs_vehicle ON dtcs (vehicle_id);
