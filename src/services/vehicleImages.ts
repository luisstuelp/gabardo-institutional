import { supabase } from '@/integrations/supabase_trucks/client';
import type { ListingType } from '@/types/database';

export const VEHICLE_IMAGE_BUCKET = 'vehicles';

export function getVehicleImageTable(listingType: ListingType) {
    switch (listingType) {
        case 'truck': return 'vehicle_images' as const;
        case 'vehicle': return 'generic_vehicle_images' as const;
        case 'equipment': return 'equipment_images' as const;
    }
}

function getStoragePathFromPublicUrl(url: string): string | null {
    try {
        const pathname = new URL(url).pathname;
        const marker = `/storage/v1/object/public/${VEHICLE_IMAGE_BUCKET}/`;
        const markerIndex = pathname.indexOf(marker);
        if (markerIndex === -1) return null;
        return decodeURIComponent(pathname.slice(markerIndex + marker.length));
    } catch {
        return null;
    }
}

function resolveStoragePath(storagePath: string | null, url: string, vehicleId: string): string | null {
    const path = storagePath || getStoragePathFromPublicUrl(url);
    return path?.startsWith(`${vehicleId}/`) ? path : null;
}

export async function uploadVehicleImages(vehicleId: string, files: File[], listingType: ListingType): Promise<void> {
    if (!files.length) return;

    const table = getVehicleImageTable(listingType);
    const { data: lastImage, error: orderError } = await supabase
        .from(table)
        .select('display_order')
        .eq('vehicle_id', vehicleId)
        .order('display_order', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (orderError) throw orderError;

    let nextDisplayOrder = lastImage?.display_order ?? 0;
    let hasImages = Boolean(lastImage);
    const uploadedPaths: string[] = [];
    const insertedImageIds: string[] = [];

    try {
        for (const file of files) {
            const imageId = crypto.randomUUID();
            const storagePath = `${vehicleId}/${imageId}`;
            const { error: uploadError } = await supabase.storage
                .from(VEHICLE_IMAGE_BUCKET)
                .upload(storagePath, file, { upsert: false });

            if (uploadError) throw uploadError;
            uploadedPaths.push(storagePath);

            const { data: publicUrlData } = supabase.storage
                .from(VEHICLE_IMAGE_BUCKET)
                .getPublicUrl(storagePath);

            nextDisplayOrder += 1;
            const { error: insertError } = await supabase
                .from(table)
                .insert({
                    id: imageId,
                    vehicle_id: vehicleId,
                    url: publicUrlData.publicUrl,
                    storage_path: storagePath,
                    alt: file.name,
                    is_primary: !hasImages,
                    display_order: nextDisplayOrder,
                });

            if (insertError) throw insertError;
            insertedImageIds.push(imageId);
            hasImages = true;
        }
    } catch (error) {
        if (uploadedPaths.length > 0) {
            const { error: cleanupError } = await supabase.storage
                .from(VEHICLE_IMAGE_BUCKET)
                .remove(uploadedPaths);

            if (cleanupError) {
                console.error('Could not roll back uploaded vehicle images:', cleanupError);
                throw error;
            }
        }

        if (insertedImageIds.length > 0) {
            const { error: cleanupError } = await supabase
                .from(table)
                .delete()
                .in('id', insertedImageIds);

            if (cleanupError) console.error('Could not roll back vehicle image records:', cleanupError);
        }

        throw error;
    } finally {
        uploadedPaths.length = 0;
        insertedImageIds.length = 0;
    }
}

export async function deleteVehicleImage(vehicleId: string, imageId: string, listingType: ListingType): Promise<void> {
    const table = getVehicleImageTable(listingType);
    const { data: image, error: readError } = await supabase
        .from(table)
        .select('storage_path,url')
        .eq('id', imageId)
        .eq('vehicle_id', vehicleId)
        .single();

    if (readError) throw readError;

    const storagePath = resolveStoragePath(image.storage_path, image.url, vehicleId);
    if (storagePath) {
        const { error: storageError } = await supabase.storage
            .from(VEHICLE_IMAGE_BUCKET)
            .remove([storagePath]);
        if (storageError) throw storageError;
    }

    const { error: deleteError } = await supabase
        .from(table)
        .delete()
        .eq('id', imageId)
        .eq('vehicle_id', vehicleId);

    if (deleteError) throw deleteError;
}

export async function deleteVehicleImagesFromStorage(vehicleId: string, listingType: ListingType): Promise<void> {
    const table = getVehicleImageTable(listingType);
    const { data: images, error: readError } = await supabase
        .from(table)
        .select('storage_path,url')
        .eq('vehicle_id', vehicleId);

    if (readError) throw readError;

    const paths = (images ?? [])
        .map((image) => resolveStoragePath(image.storage_path, image.url, vehicleId))
        .filter((path): path is string => Boolean(path));

    if (paths.length === 0) return;

    const { error: storageError } = await supabase.storage
        .from(VEHICLE_IMAGE_BUCKET)
        .remove(paths);

    if (storageError) throw storageError;
    paths.length = 0;
}
