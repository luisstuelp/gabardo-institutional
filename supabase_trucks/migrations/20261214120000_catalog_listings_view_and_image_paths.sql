-- One read model for every public listing type, with an explicit discriminator.
-- Storage paths point to: {listing_id}/{image_id}

ALTER TABLE trucks.vehicle_images
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

ALTER TABLE trucks.generic_vehicle_images
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

ALTER TABLE trucks.equipment_images
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

-- Deleting a truck must behave like deleting the other listing categories:
-- favorites disappear and leads retain their contact record without the listing.
ALTER TABLE trucks.favorites
  DROP CONSTRAINT IF EXISTS favorites_vehicle_id_fkey;
ALTER TABLE trucks.favorites
  ADD CONSTRAINT favorites_vehicle_id_fkey
  FOREIGN KEY (vehicle_id) REFERENCES trucks.vehicles(id) ON DELETE CASCADE;

ALTER TABLE trucks.leads
  DROP CONSTRAINT IF EXISTS leads_vehicle_id_fkey;
ALTER TABLE trucks.leads
  ADD CONSTRAINT leads_vehicle_id_fkey
  FOREIGN KEY (vehicle_id) REFERENCES trucks.vehicles(id) ON DELETE SET NULL;

-- Trucks were missing the admin write policies already present on the other
-- listing tables. Keep the same role check for all three categories.
DROP POLICY IF EXISTS "Admins manage trucks vehicles" ON trucks.vehicles;
CREATE POLICY "Admins manage trucks vehicles" ON trucks.vehicles
  FOR ALL TO authenticated
  USING (trucks.has_role(auth.uid(), 'admin'::trucks.app_role))
  WITH CHECK (trucks.has_role(auth.uid(), 'admin'::trucks.app_role));

DROP POLICY IF EXISTS "Admins manage truck images" ON trucks.vehicle_images;
CREATE POLICY "Admins manage truck images" ON trucks.vehicle_images
  FOR ALL TO authenticated
  USING (trucks.has_role(auth.uid(), 'admin'::trucks.app_role))
  WITH CHECK (trucks.has_role(auth.uid(), 'admin'::trucks.app_role));

-- The frontend uses the existing public `vehicles` bucket for every category.
INSERT INTO storage.buckets (id, name, public)
VALUES ('vehicles', 'vehicles', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "Public can view marketplace vehicle images" ON storage.objects;
CREATE POLICY "Public can view marketplace vehicle images" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'vehicles');

DROP POLICY IF EXISTS "Admins manage marketplace vehicle images" ON storage.objects;
CREATE POLICY "Admins manage marketplace vehicle images" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'vehicles' AND trucks.has_role(auth.uid(), 'admin'::trucks.app_role))
  WITH CHECK (bucket_id = 'vehicles' AND trucks.has_role(auth.uid(), 'admin'::trucks.app_role));

CREATE OR REPLACE VIEW trucks.catalog_listings
WITH (security_invoker = true)
AS
SELECT
  v.id,
  'truck'::TEXT AS listing_type,
  'Caminhão'::TEXT AS category,
  v.title,
  v.slug,
  v.brand,
  v.model,
  v.year_manufacture,
  v.year_model,
  v.price,
  v.mileage::BIGINT AS mileage,
  v.fuel::TEXT AS fuel,
  v.transmission::TEXT AS transmission,
  v.axle_config,
  v.power,
  v.color,
  v.description,
  v.specs,
  v.fipe_code,
  v.fipe_value,
  v.is_featured,
  v.is_special_offer,
  v.is_semi_new,
  v.is_single_owner,
  v.status::TEXT AS status,
  v.branch_id,
  NULL::TEXT AS condition,
  v.created_at,
  v.updated_at,
  COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'vehicle_id', i.vehicle_id,
        'url', i.url,
        'storage_path', i.storage_path,
        'alt', i.alt,
        'is_primary', i.is_primary,
        'display_order', i.display_order,
        'created_at', i.created_at
      ) ORDER BY i.is_primary DESC NULLS LAST, i.display_order ASC NULLS LAST, i.created_at ASC
    )
    FROM trucks.vehicle_images AS i
    WHERE i.vehicle_id = v.id
  ), '[]'::JSONB) AS images
FROM trucks.vehicles AS v

UNION ALL

SELECT
  v.id,
  'vehicle'::TEXT AS listing_type,
  v.category,
  v.title,
  v.slug,
  v.brand,
  v.model,
  v.year_manufacture,
  v.year_model,
  v.price,
  v.mileage,
  v.fuel::TEXT AS fuel,
  v.transmission::TEXT AS transmission,
  v.axle_config,
  v.power,
  v.color,
  v.description,
  v.specs,
  v.fipe_code,
  v.fipe_value,
  v.is_featured,
  v.is_special_offer,
  v.is_semi_new,
  v.is_single_owner,
  v.status::TEXT AS status,
  v.branch_id,
  NULL::TEXT AS condition,
  v.created_at,
  v.updated_at,
  COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'vehicle_id', i.vehicle_id,
        'url', i.url,
        'storage_path', i.storage_path,
        'alt', i.alt,
        'is_primary', i.is_primary,
        'display_order', i.display_order,
        'created_at', i.created_at
      ) ORDER BY i.is_primary DESC NULLS LAST, i.display_order ASC NULLS LAST, i.created_at ASC
    )
    FROM trucks.generic_vehicle_images AS i
    WHERE i.vehicle_id = v.id
  ), '[]'::JSONB) AS images
FROM trucks.generic_vehicles AS v

UNION ALL

SELECT
  e.id,
  'equipment'::TEXT AS listing_type,
  e.category,
  e.title,
  e.slug,
  COALESCE(e.brand, e.category, 'Equipamento') AS brand,
  COALESCE(e.model, e.title) AS model,
  e.year_manufacture,
  e.year_model,
  e.price,
  0::BIGINT AS mileage,
  'diesel'::TEXT AS fuel,
  'manual'::TEXT AS transmission,
  NULL::TEXT AS axle_config,
  NULL::TEXT AS power,
  NULL::TEXT AS color,
  e.description,
  e.specs,
  NULL::TEXT AS fipe_code,
  NULL::NUMERIC AS fipe_value,
  e.is_featured,
  FALSE AS is_special_offer,
  FALSE AS is_semi_new,
  FALSE AS is_single_owner,
  e.status::TEXT AS status,
  e.branch_id,
  e.condition,
  e.created_at,
  e.updated_at,
  COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'vehicle_id', i.vehicle_id,
        'url', i.url,
        'storage_path', i.storage_path,
        'alt', i.alt,
        'is_primary', i.is_primary,
        'display_order', i.display_order,
        'created_at', i.created_at
      ) ORDER BY i.is_primary DESC NULLS LAST, i.display_order ASC NULLS LAST, i.created_at ASC
    )
    FROM trucks.equipment_images AS i
    WHERE i.vehicle_id = e.id
  ), '[]'::JSONB) AS images
FROM trucks.equipment AS e;

GRANT SELECT ON trucks.catalog_listings TO anon, authenticated, service_role;
GRANT SELECT ON trucks.vehicles, trucks.vehicle_images,
  trucks.generic_vehicles, trucks.generic_vehicle_images,
  trucks.equipment, trucks.equipment_images TO service_role;

COMMENT ON VIEW trucks.catalog_listings IS
  'Unified catalog read model. listing_type identifies the source table: truck=vehicles, vehicle=generic_vehicles, equipment=equipment.';

NOTIFY pgrst, 'reload schema';
