import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportError } from '@/telemetry';
import ImageGallery from '@/components/organisms/OrganismImageGallery.vue';

// Stub the browser-only dynamic import so it resolves without installing
// `window.lightGallery`, exercising the missing-global branch in mounted().
vi.mock('lightgallery.js', () => ({}));
vi.mock('@/telemetry', () => ({
    reportError: vi.fn(),
}));

describe('OrganismImageGallery.vue mounted()', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        delete window.lightGallery;
    });

    it('reports a missing global once after the dynamic import resolves', async () => {
        const ctx = {
            ...ImageGallery.data(),
            lightGalleryError: new Error('lightGallery global unavailable'),
            updateImages: vi.fn(),
        };

        await ImageGallery.mounted.call(ctx);

        expect(ctx.lightGalleryLoaded).toBe(false);
        expect(reportError).toHaveBeenCalledTimes(1);
        expect(reportError).toHaveBeenCalledWith(
            ctx.lightGalleryError,
            expect.objectContaining({
                source: 'image_gallery',
                failure: 'lightgallery_missing',
            }),
        );
        expect(ctx.updateImages).toHaveBeenCalledTimes(1);
    });

    it('marks the gallery loaded when the import installs the global', async () => {
        const init = vi.fn();
        window.lightGallery = init;
        const ctx = {
            ...ImageGallery.data(),
            lightGalleryError: new Error('lightGallery global unavailable'),
            updateImages: vi.fn(),
        };

        await ImageGallery.mounted.call(ctx);

        expect(ctx.lightGalleryLoaded).toBe(true);
        expect(reportError).not.toHaveBeenCalled();
        expect(ctx.updateImages).toHaveBeenCalledTimes(1);
    });
});
