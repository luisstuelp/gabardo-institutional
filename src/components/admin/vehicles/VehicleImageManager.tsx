import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase_trucks/client';
import { Button } from '@/components/ui/button_trucks';
import { Input } from '@/components/ui/input';
import { Loader2, Trash2, Star, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { ListingType } from '@/types/database';
import { deleteVehicleImage, getVehicleImageTable, uploadVehicleImages } from '@/services/vehicleImages';

interface VehicleImageManagerProps {
    vehicleId: string;
    listingType: ListingType;
}

export function VehicleImageManager({ vehicleId, listingType }: VehicleImageManagerProps) {
    const queryClient = useQueryClient();
    const [uploading, setUploading] = useState(false);
    const table = getVehicleImageTable(listingType);

    const { data: images, isLoading } = useQuery({
        queryKey: ['admin-vehicle-images', listingType, vehicleId],
        queryFn: async () => {
            const { data, error } = await supabase
                .from(table)
                .select('*')
                .eq('vehicle_id', vehicleId)
                .order('display_order', { ascending: true });
            if (error) throw error;
            return data;
        },
    });

    const invalidateImageCaches = () => Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-vehicle-images', listingType, vehicleId] }),
        queryClient.invalidateQueries({ queryKey: ['vehicle-images-batch'] }),
    ]);

    const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const input = event.currentTarget;
        try {
            setUploading(true);
            const files = input.files;
            if (!files || files.length === 0) return;

            await uploadVehicleImages(vehicleId, Array.from(files), listingType);
            toast.success('Imagens enviadas com sucesso!');
            await invalidateImageCaches();
        } catch (error) {
            console.error('Upload error:', error);
            toast.error('Erro ao enviar imagem. Verifique o bucket de imagens e tente novamente.');
        } finally {
            setUploading(false);
            input.value = '';
        }
    };

    const deleteImage = useMutation({
        mutationFn: (imageId: string) => deleteVehicleImage(vehicleId, imageId, listingType),
        onSuccess: () => {
            toast.success('Imagem removida');
            void invalidateImageCaches();
        },
        onError: (error) => {
            console.error('Image deletion error:', error);
            toast.error('Erro ao remover imagem. Tente novamente.');
        },
    });

    const setPrimary = useMutation({
        mutationFn: async (imageId: string) => {
            const { error: resetError } = await supabase
                .from(table)
                .update({ is_primary: false })
                .eq('vehicle_id', vehicleId);
            if (resetError) throw resetError;

            const { error: primaryError } = await supabase
                .from(table)
                .update({ is_primary: true })
                .eq('id', imageId)
                .eq('vehicle_id', vehicleId);
            if (primaryError) throw primaryError;
        },
        onSuccess: () => {
            toast.success('Imagem principal definida');
            void invalidateImageCaches();
        },
        onError: (error) => {
            console.error('Primary image update error:', error);
            toast.error('Erro ao definir imagem principal. Tente novamente.');
        },
    });

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="outline" className="relative" disabled={uploading}>
                    {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Adicionar Fotos
                    <Input
                        type="file"
                        multiple
                        accept="image/*"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={handleUpload}
                        disabled={uploading}
                    />
                </Button>
                <span className="text-sm text-muted-foreground">Suporta JPG, PNG, WEBP</span>
            </div>

            {isLoading ? (
                <div>Carregando imagens...</div>
            ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {images?.map((img) => (
                        <div key={img.id} className="relative group rounded-lg overflow-hidden border bg-gray-50 aspect-video">
                            <img src={img.url} alt={img.alt || 'Imagem do anúncio'} className="w-full h-full object-cover" />

                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <Button
                                    size="icon"
                                    variant={img.is_primary ? 'default' : 'secondary'}
                                    className={img.is_primary ? 'bg-blue-600 hover:bg-blue-700' : ''}
                                    onClick={() => setPrimary.mutate(img.id)}
                                    title="Definir como Principal"
                                >
                                    <Star className={`h-4 w-4 ${img.is_primary ? 'fill-white' : ''}`} />
                                </Button>
                                <Button size="icon" variant="destructive" onClick={() => deleteImage.mutate(img.id)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>

                            {img.is_primary && (
                                <div className="absolute top-2 left-2 bg-blue-600 text-white text-xs px-2 py-1 rounded">
                                    Principal
                                </div>
                            )}
                        </div>
                    ))}
                    {images?.length === 0 && (
                        <div className="col-span-full h-32 flex items-center justify-center border-dashed border-2 rounded-lg text-muted-foreground">
                            Nenhuma imagem cadastrada
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
