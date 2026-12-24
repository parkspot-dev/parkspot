import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import reviewSpot from '@/store/reviewSpot/index.js';
import { mayaClient } from '@/services/api';
import ImageUploadService from '@/services/ImageUploadService';

vi.mock('@/services/api', () => ({
    mayaClient: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
    },
}));

vi.mock('@/services/ImageUploadService', () => ({
    default: {
        uploadImages: vi.fn(),
    },
}));

vi.mock('@/telemetry', () => ({
    reportError: vi.fn(),
}));

vi.mock('@/router', () => ({
    default: {
        push: vi.fn(),
    },
}));

function buildReplacedState(overrides = {}) {
    return {
        reviewSpot: {
            SO: {
                userName: 'user-1',
                spotId: 1698,
                fullName: 'Test User',
                mobile: '8092996057',
                email: 'test@example.com',
                address: '123 Street',
                ApartmentName: 'Apt',
                city: 'Hyderabad',
                area: '',
                latlong: '17.385,78.4867',
                spotImagesList: [],
                thumbnailImage: '',
                uploadImages: [],
                Facilities: [],
                ...(overrides.SO || {}),
            },
            Rent: {
                totalSlots: 1,
                baseAmount: 5000,
                rentUnit: 2,
                parkingSize: 0,
                siteType: 1,
                ...(overrides.Rent || {}),
            },
            Booking: {
                startDate: '0001-01-01T00:00:00Z',
                endDate: '0001-01-01T00:00:00Z',
                lastCallDate: '2026-12-19T08:04:05Z',
                duration: '',
                spotrequestStatus: 4,
                remark: '',
                ...(overrides.Booking || {}),
            },
            isLoading: false,
            latlongError: '',
            mobileError: '',
            cityError: '',
            spotImagesError: [],
            status: 'none',
            statusMessage: '',
            updatedFields: overrides.updatedFields || [],
            updatedFacilities: [],
            UsersSpots: [],
            UsersSpotRequests: [],
        },
    };
}

describe('Vuex - reviewSpot module', () => {
    let store;

    beforeEach(() => {
        vi.clearAllMocks();
        store = createStore({
            modules: {
                reviewSpot,
            },
        });
    });

    afterEach(() => {
        store = null;
    });

    describe('saveForm after replaceState (SSG hydration)', () => {
        it('uploads SO.uploadImages and passes SpotImageURLs to PATCH /owner/spot-request', async () => {
            const mockFile = { file: new File(['img'], 'spot.png', { type: 'image/png' }), preview: 'data:image/png;base64,abc' };
            const uploadedUrl = 'https://blob.example.com/tmp/1698:123.png';

            store.replaceState(
                buildReplacedState({
                    SO: { uploadImages: [mockFile] },
                    updatedFields: ['uploadImages'],
                }),
            );

            ImageUploadService.uploadImages.mockResolvedValue({
                success: true,
                urls: [uploadedUrl],
            });
            mayaClient.patch.mockResolvedValue({ ID: 1698 });

            await store.dispatch('reviewSpot/saveForm');

            expect(ImageUploadService.uploadImages).toHaveBeenCalledWith(
                [mockFile],
                1698,
            );
            expect(mayaClient.patch).toHaveBeenCalledWith(
                '/owner/spot-request',
                expect.objectContaining({
                    SpotImageURLs: [uploadedUrl],
                    FieldMask: expect.arrayContaining(['SpotImageURLs']),
                }),
            );
            expect(store.state.reviewSpot.status).toBe('success');
        });

        it('does not call PATCH when image upload fails', async () => {
            const mockFile = { file: new File(['img'], 'spot.png', { type: 'image/png' }), preview: 'data:image/png;base64,abc' };

            store.replaceState(
                buildReplacedState({
                    SO: { uploadImages: [mockFile] },
                    updatedFields: ['uploadImages'],
                }),
            );

            ImageUploadService.uploadImages.mockResolvedValue({
                success: false,
                DisplayMsg: 'Some images failed to upload. Please retry.',
            });

            await store.dispatch('reviewSpot/saveForm');

            expect(mayaClient.patch).not.toHaveBeenCalled();
            expect(store.state.reviewSpot.status).toBe('error');
            expect(store.state.reviewSpot.statusMessage).toBe(
                'Some images failed to upload. Please retry.',
            );
        });

        it('skips image upload when neither uploadImages nor spotImagesList changed', async () => {
            store.replaceState(
                buildReplacedState({
                    updatedFields: ['city'],
                }),
            );
            mayaClient.patch.mockResolvedValue({ ID: 1698 });

            await store.dispatch('reviewSpot/saveForm');

            expect(ImageUploadService.uploadImages).not.toHaveBeenCalled();
            expect(mayaClient.patch).toHaveBeenCalledWith(
                '/owner/spot-request',
                expect.objectContaining({
                    SpotImageURLs: [],
                    FieldMask: expect.arrayContaining(['City']),
                }),
            );
        });
    });

    describe('setSpotImageError after replaceState', () => {
        it('updates spotImagesError on the replaced state', () => {
            store.replaceState(buildReplacedState());

            store.dispatch('reviewSpot/setSpotImageError', {
                index: 0,
                message: 'Invalid URL',
            });

            expect(store.state.reviewSpot.spotImagesError).toEqual(['Invalid URL']);
        });
    });
});
