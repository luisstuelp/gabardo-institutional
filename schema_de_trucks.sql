-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE trucks.branches (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  region text NOT NULL,
  address text,
  phone text,
  whatsapp text,
  email text,
  is_headquarters boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT branches_pkey PRIMARY KEY (id)
);
CREATE TABLE trucks.vehicles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  title text NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  year_manufacture integer NOT NULL,
  year_model integer NOT NULL,
  price numeric NOT NULL,
  mileage integer NOT NULL,
  fuel USER-DEFINED NOT NULL DEFAULT 'diesel'::trucks.fuel_type,
  transmission USER-DEFINED NOT NULL DEFAULT 'manual'::trucks.transmission_type,
  axle_config text,
  power text,
  color text,
  description text,
  specs jsonb,
  fipe_code text,
  fipe_value numeric,
  is_featured boolean DEFAULT false,
  is_special_offer boolean DEFAULT false,
  is_semi_new boolean DEFAULT false,
  is_single_owner boolean DEFAULT false,
  status USER-DEFINED NOT NULL DEFAULT 'available'::trucks.vehicle_status,
  branch_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT vehicles_pkey PRIMARY KEY (id),
  CONSTRAINT vehicles_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES trucks.branches(id)
);
CREATE TABLE trucks.vehicle_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  url text NOT NULL,
  alt text,
  is_primary boolean DEFAULT false,
  display_order integer DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT vehicle_images_pkey PRIMARY KEY (id),
  CONSTRAINT vehicle_images_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES trucks.vehicles(id)
);
CREATE TABLE trucks.user_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  full_name text,
  phone text,
  email text,
  avatar_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id)
);
CREATE TABLE trucks.user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role USER-DEFINED NOT NULL DEFAULT 'user'::trucks.app_role,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_roles_pkey PRIMARY KEY (id),
  CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id)
);
CREATE TABLE trucks.favorites (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  vehicle_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  listing_type text NOT NULL DEFAULT 'truck'::text,
  generic_vehicle_id uuid,
  equipment_id uuid,
  CONSTRAINT favorites_pkey PRIMARY KEY (id),
  CONSTRAINT favorites_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES trucks.vehicles(id),
  CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id),
  CONSTRAINT favorites_generic_vehicle_id_fkey FOREIGN KEY (generic_vehicle_id) REFERENCES trucks.generic_vehicles(id),
  CONSTRAINT favorites_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES trucks.equipment(id)
);
CREATE TABLE trucks.leads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid,
  branch_id uuid,
  user_id uuid,
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  message text,
  source text DEFAULT 'website'::text,
  status text DEFAULT 'new'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  listing_type text NOT NULL DEFAULT 'truck'::text,
  generic_vehicle_id uuid,
  equipment_id uuid,
  CONSTRAINT leads_pkey PRIMARY KEY (id),
  CONSTRAINT leads_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES trucks.vehicles(id),
  CONSTRAINT leads_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES trucks.branches(id),
  CONSTRAINT leads_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id),
  CONSTRAINT leads_generic_vehicle_id_fkey FOREIGN KEY (generic_vehicle_id) REFERENCES trucks.generic_vehicles(id),
  CONSTRAINT leads_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES trucks.equipment(id)
);
CREATE TABLE trucks.chats (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  title text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT chats_pkey PRIMARY KEY (id),
  CONSTRAINT chats_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id)
);
CREATE TABLE trucks.chat_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL,
  role text NOT NULL CHECK (role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])),
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_pkey PRIMARY KEY (id),
  CONSTRAINT chat_messages_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES trucks.chats(id)
);
CREATE TABLE trucks.users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (btrim(email) <> ''::text),
  password_hash text NOT NULL,
  full_name text,
  email_verified_at timestamp with time zone,
  is_admin boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE TABLE trucks.user_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  last_seen_at timestamp with time zone,
  user_agent text,
  ip_address inet,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id)
);
CREATE TABLE trucks.password_reset_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id),
  CONSTRAINT password_reset_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES trucks.users(id)
);
CREATE TABLE trucks.generic_vehicles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Veículo'::text,
  brand text NOT NULL,
  model text NOT NULL,
  year_manufacture integer NOT NULL DEFAULT 0,
  year_model integer NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0::numeric),
  mileage bigint NOT NULL DEFAULT 0 CHECK (mileage >= 0),
  fuel USER-DEFINED NOT NULL DEFAULT 'gas'::trucks.fuel_type,
  transmission USER-DEFINED NOT NULL DEFAULT 'manual'::trucks.transmission_type,
  axle_config text,
  power text,
  color text,
  description text,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  fipe_code text,
  fipe_value numeric,
  is_featured boolean NOT NULL DEFAULT false,
  is_special_offer boolean NOT NULL DEFAULT false,
  is_semi_new boolean NOT NULL DEFAULT false,
  is_single_owner boolean NOT NULL DEFAULT false,
  status USER-DEFINED NOT NULL DEFAULT 'available'::trucks.vehicle_status,
  branch_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT generic_vehicles_pkey PRIMARY KEY (id),
  CONSTRAINT generic_vehicles_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES trucks.branches(id)
);
CREATE TABLE trucks.equipment (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Equipamento'::text,
  brand text,
  model text,
  condition text,
  year_manufacture integer NOT NULL DEFAULT 0,
  year_model integer NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0::numeric),
  description text,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_featured boolean NOT NULL DEFAULT false,
  status USER-DEFINED NOT NULL DEFAULT 'available'::trucks.vehicle_status,
  branch_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT equipment_pkey PRIMARY KEY (id),
  CONSTRAINT equipment_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES trucks.branches(id)
);
CREATE TABLE trucks.generic_vehicle_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  url text NOT NULL,
  alt text,
  is_primary boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT generic_vehicle_images_pkey PRIMARY KEY (id),
  CONSTRAINT generic_vehicle_images_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES trucks.generic_vehicles(id)
);
CREATE TABLE trucks.equipment_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  url text NOT NULL,
  alt text,
  is_primary boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT equipment_images_pkey PRIMARY KEY (id),
  CONSTRAINT equipment_images_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES trucks.equipment(id)
);