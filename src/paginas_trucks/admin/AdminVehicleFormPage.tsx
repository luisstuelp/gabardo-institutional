import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate, useSearchParams } from '@/lib/next-router-compat';
import { useAdminVehicle, useAdminVehicleMutations } from '@/hooks/useAdminVehicles';
import { VehicleForm, VehicleFormValues } from '@/components/admin/vehicles/VehicleForm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button_trucks';
import { ArrowLeft } from 'lucide-react';
import { VehicleImageManager } from '@/components/admin/vehicles/VehicleImageManager';
import { useAppDispatch } from '@/store';
import { clearSelectedVehicle } from '@/store/slices/vehiclesSlice';
import { parseListingType } from '@/lib/vehicle-routing';
import { toast } from 'sonner';

import { uploadVehicleImages } from '@/services/vehicleImages';

export default function AdminVehicleFormPage() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const queryClient = useQueryClient();
    const isEditing = !!id;

    const listingType = parseListingType(searchParams.get('tipo'));
    const { data: vehicle, isLoading: isFetching, error: vehicleError } = useAdminVehicle(id, listingType);
    const { createVehicle, updateVehicle } = useAdminVehicleMutations();
    const [isSaving, setIsSaving] = useState(false);
    const savingRef = useRef(false);

    const handleSubmit = async (data: VehicleFormValues, files?: File[]): Promise<boolean> => {
        if (savingRef.current) return false;

        savingRef.current = true;
        setIsSaving(true);
        try {
            if (isEditing && id) {
                await updateVehicle({ id, data });
                if (files && files.length > 0) {
                    await uploadVehicleImages(id, files, data.listing_type);
                    await Promise.all([
                        queryClient.invalidateQueries({ queryKey: ['admin-vehicle-images', data.listing_type, id] }),
                        queryClient.invalidateQueries({ queryKey: ['vehicle-images-batch'] }),
                    ]);
                }
                dispatch(clearSelectedVehicle());
                navigate('/admin/veiculos/veiculos');
            } else {
                const newVehicle = await createVehicle(data);
                if (!newVehicle) {
                    throw new Error('Veiculo nao foi criado.');
                }
                if (files && files.length > 0) {
                    try {
                        await uploadVehicleImages(newVehicle.id, files, data.listing_type);
                        await queryClient.invalidateQueries({ queryKey: ['vehicle-images-batch'] });
                    } catch (uploadError) {
                        console.error('Listing created, but image upload failed:', uploadError);
                        toast.error('Anúncio criado. As fotos podem ser enviadas pela tela de edição.');
                        dispatch(clearSelectedVehicle());
                        navigate(`/admin/veiculos/veiculos/${newVehicle.id}?tipo=${newVehicle.listing_type ?? data.listing_type}`);
                        return true;
                    }
                }
                dispatch(clearSelectedVehicle());
            }
            return true;
        } catch (error) {
            console.error('Error saving vehicle:', error);
            return false;
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
    };

    if (isEditing && isFetching) {
        return <div>Carregando...</div>;
    }

    if (isEditing && !vehicle) {
        return (
            <div className="space-y-4">
                <p role="alert" className="text-red-600">
                    {vehicleError || 'Veículo não encontrado. Não é possível editar este cadastro.'}
                </p>
                <Button variant="outline" onClick={() => navigate('/admin/veiculos/veiculos')}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para veículos
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/admin/veiculos/veiculos')}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <h1 className="text-3xl font-bold font-montserrat text-primary">
                    {isEditing ? 'Editar Veículo' : 'Novo Veículo'}
                </h1>
            </div>

            <div className="grid gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Dados do Veículo</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <VehicleForm
                            key={id ?? 'new'}
                            initialData={vehicle}
                            onSubmit={handleSubmit}
                            isLoading={isFetching || isSaving}
                        />
                    </CardContent>
                </Card>

                {isEditing && id && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Galeria de Imagens</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <VehicleImageManager vehicleId={id} listingType={vehicle?.listing_type ?? 'truck'} />
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
