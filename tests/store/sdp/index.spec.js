import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import spot from '@/store/sdp/index.js';
import { mayaClient } from '@/services/api';
import { getPaymentAppTypeLabel } from '@/constant/enums';
import ImageUploadService from '@/services/ImageUploadService';

vi.mock('@/services/api', () => ({
    mayaClient: {
        get: vi.fn(),
        post: vi.fn(),
        delete: vi.fn(),
    },
}));

vi.mock('@/constant/enums', () => ({
    getPaymentAppTypeLabel: vi.fn(),
}));

vi.mock('@/services/ImageUploadService', () => ({
    default: {
        uploadImages: vi.fn(),
    },
}));

describe('Vuex - spot module', () => {
    let store;

    beforeEach(() => {
        vi.clearAllMocks();

        store = createStore({
            modules: {
                spot: {
                    ...spot,
                    state: { ...spot.state },
                },
            },
        });
    });

    afterEach(() => {
        store = null;
    });

    describe('mutations', () => {
        it('update-spot-details', () => {
            const data = { SiteID: 'S1' };
            store.commit('spot/update-spot-details', data);
            expect(store.state.spot.spotDetails).toEqual(data);
        });

        it('update-is-available sets boolean based on number', () => {
            store.commit('spot/update-is-available', 2);
            expect(store.state.spot.isAvailable).toBe(true);
            store.commit('spot/update-is-available', 0);
            expect(store.state.spot.isAvailable).toBe(false);
        });

        it('update-image maps ImageURL correctly', () => {
            store.commit('spot/update-image', [
                { ImageURL: 'img1.jpg' },
                { ImageURL: 'img2.jpg' },
            ]);
            expect(store.state.spot.images).toEqual(['img1.jpg', 'img2.jpg']);
        });

        it('update-thumbnail-image wraps a real thumbnail', () => {
            store.commit('spot/update-thumbnail-image', 'thumb.jpg');
            expect(store.state.spot.thumbnail).toEqual(['thumb.jpg']);
        });

        it('update-thumbnail-image keeps thumbnail empty for blank or missing values', () => {
            for (const value of ['', '   ', null, undefined]) {
                store.commit('spot/update-thumbnail-image', value);
                expect(store.state.spot.thumbnail).toEqual([]);
            }
        });

        it('update-spot-address updates selected field (Address, Area, or City)', () => {
            store.state.spot.spotDetails = {
                Address: 'Old Address',
                Area: 'Old Area',
                City: 'Old City',
            };

            store.commit('spot/update-spot-address', {
                field: 'Address',
                value: 'New Address',
            });
            expect(store.state.spot.spotDetails.Address).toBe('New Address');

            store.commit('spot/update-spot-address', {
                field: 'Area',
                value: 'New Area',
            });
            expect(store.state.spot.spotDetails.Area).toBe('New Area');

            store.commit('spot/update-spot-address', {
                field: 'City',
                value: 'New City',
            });
            expect(store.state.spot.spotDetails.City).toBe('New City');
        });
    });

    describe('actions', () => {
        it('getSpotDetails commits correct data and maps SlotsAvailable to boolean', async () => {
            const apiResponse = {
                Site: {
                    SiteID: 'SITE_1',
                    Name: 'Test Spot',
                    Address: 'Bangalore',
                    Lat: 12,
                    Long: 77,
                    Rate: 50,
                    SlotsAvailable: 0,
                    SiteImages: [{ ImageURL: 'a.jpg' }],
                    SiteImageURI: 'thumb.jpg',
                },
                User: { Name: 'Owner' },
                Bookings: [{ id: 1 }],
                Account: {
                    UpiID: 'test@upi',
                    PaymentApp: 'GPAY',
                },
            };

            mayaClient.get.mockResolvedValue(apiResponse);
            getPaymentAppTypeLabel.mockReturnValue('Google Pay');

            await store.dispatch('spot/getSpotDetails', { spotId: 'SITE_1' });

            expect(store.state.spot.spotDetails.SiteID).toBe('SITE_1');
            expect(store.state.spot.ownerInfoDetails).toEqual(apiResponse.User);
            expect(store.state.spot.spotInProgressBookings).toEqual(
                apiResponse.Bookings,
            );
            expect(store.state.spot.paymentDetails).toBe('test@upi/Google Pay');
            expect(store.state.spot.isAvailable).toBe(false);
            expect(store.state.spot.images).toEqual(['a.jpg']);
            expect(store.state.spot.thumbnail).toEqual(['thumb.jpg']);
            expect(store.state.spot.title).toBe('Test Spot');
            expect(store.state.spot.loading).toBe(false);
            expect(store.state.spot.selectedSpot[0].SlotsAvailable).toBe(false);
        });

        it('setPaymentDetails with bank account', async () => {
            await store.dispatch('spot/setPaymentDetails', {
                BankAccountNumber: '123',
                IFSCCode: 'IFSC001',
            });
            expect(store.state.spot.paymentDetails).toBe('123/IFSC001');
        });

        it('updateAvailability posts updated site with correct payload', async () => {
            store.state.spot.spotDetails = { SlotsAvailable: 0 };

            await store.dispatch('spot/updateAvailability', 5);

            expect(store.state.spot.spotDetails.SlotsAvailable).toBe(5);
            expect(store.state.spot.spotDetails.LastCallDate).toEqual(
                expect.any(String),
            );
            expect(mayaClient.post).toHaveBeenCalledWith(
                '/owner/update-site',
                store.state.spot.spotDetails,
            );
        });

        it('updateImages uploads new images, keeps existing ones, and posts updated site', async () => {
            store.state.spot.spotDetails = {
                SiteID: 'SITE_1',
                SiteImages: [],
            };

            const updatedImages = [
                {
                    isNew: false,
                    preview: 'https://cdn.old-image.com/old.jpg',
                },
                {
                    isNew: true,
                    file: new File(['img'], 'new.jpg'),
                },
            ];

            ImageUploadService.uploadImages.mockResolvedValue({
                success: true,
                urls: ['https://cdn.new-image.com/new.jpg'],
            });
            await store.dispatch('spot/updateImages', updatedImages);

            expect(ImageUploadService.uploadImages).toHaveBeenCalledWith(
                [updatedImages[1].file],
                'SITE_1',
            );

            expect(store.state.spot.spotDetails.SiteImages).toEqual([
                'https://cdn.old-image.com/old.jpg',
                'https://cdn.new-image.com/new.jpg',
            ]);

            expect(store.state.spot.spotDetails.LastCallDate).toEqual(
                expect.any(String),
            );

            expect(mayaClient.post).toHaveBeenCalledWith(
                '/owner/update-site',
                store.state.spot.spotDetails,
            );
        });

        it('updateLastCallDate posts updated site with correct payload', async () => {
            store.state.spot.spotDetails = {};

            await store.dispatch('spot/updateLastCallDate', '2024-01-01');

            expect(store.state.spot.spotDetails.LastCallDate).toBe(
                '2024-01-01',
            );
            expect(mayaClient.post).toHaveBeenCalledWith(
                '/owner/update-site',
                store.state.spot.spotDetails,
            );
        });

        it('updateRemark posts updated site with remark and date', async () => {
            store.state.spot.spotDetails = {};

            await store.dispatch('spot/updateRemark', 'Called owner');

            expect(store.state.spot.spotDetails.Remark).toBe('Called owner');
            expect(store.state.spot.spotDetails.LastCallDate).toEqual(
                expect.any(String),
            );
            expect(mayaClient.post).toHaveBeenCalledWith(
                '/owner/update-site',
                store.state.spot.spotDetails,
            );
        });

        it('updateAddress updates selected field and posts updated site', async () => {
            store.state.spot.spotDetails = {
                Address: 'Old Address',
                Area: 'Old Area',
                City: 'Old City',
            };

            await store.dispatch('spot/updateAddress', {
                field: 'Area',
                value: 'Updated Area',
            });

            expect(store.state.spot.spotDetails.Area).toBe('Updated Area');
            expect(store.state.spot.spotDetails.Address).toBe('Old Address');
            expect(store.state.spot.spotDetails.City).toBe('Old City');
            expect(mayaClient.post).toHaveBeenCalledWith(
                '/owner/update-site',
                store.state.spot.spotDetails,
            );
        });

        describe('deleteSpot', () => {
            it('throws error if reason is missing or empty', async () => {
                store.state.spot.spotDetails = {
                    SiteID: 'SITE_100',
                    Name: 'Indiranagar Spot #1',
                };
                await expect(store.dispatch('spot/deleteSpot')).rejects.toThrow(
                    'Reason is required',
                );
                await expect(
                    store.dispatch('spot/deleteSpot', ''),
                ).rejects.toThrow('Reason is required');
                await expect(
                    store.dispatch('spot/deleteSpot', '   '),
                ).rejects.toThrow('Reason is required');
            });

            it('throws error if spotDetails or SiteID is missing', async () => {
                store.state.spot.spotDetails = null;
                await expect(
                    store.dispatch(
                        'spot/deleteSpot',
                        'Owner requested deletion',
                    ),
                ).rejects.toThrow('No spot details found to delete');

                store.state.spot.spotDetails = { Name: 'Test Spot' };
                await expect(
                    store.dispatch(
                        'spot/deleteSpot',
                        'Owner requested deletion',
                    ),
                ).rejects.toThrow('No spot details found to delete');
            });

            it('calls mayaClient.delete with encoded siteId, siteName, and reason', async () => {
                store.state.spot.spotDetails = {
                    SiteID: 'SITE_100',
                    Name: 'Indiranagar Spot #1',
                };
                const mockResponse = { Success: true };
                mayaClient.delete.mockResolvedValue(mockResponse);

                const res = await store.dispatch(
                    'spot/deleteSpot',
                    'Owner requested deletion',
                );

                expect(mayaClient.delete).toHaveBeenCalledWith(
                    '/owner/site/SITE_100?site-name=Indiranagar%20Spot%20%231&reason=Owner%20requested%20deletion',
                );
                expect(res).toEqual(mockResponse);
            });

            it('throws error if response contains DisplayMsg', async () => {
                store.state.spot.spotDetails = {
                    SiteID: 'SITE_100',
                    Name: 'Test Spot',
                };
                mayaClient.delete.mockResolvedValue({
                    DisplayMsg: 'Failed to delete site due to active bookings',
                });

                await expect(
                    store.dispatch(
                        'spot/deleteSpot',
                        'Owner requested deletion',
                    ),
                ).rejects.toThrow(
                    'Failed to delete site due to active bookings',
                );
            });
        });
    });
});
