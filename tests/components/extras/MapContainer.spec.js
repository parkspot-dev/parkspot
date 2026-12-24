import { mount } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import MapContainer from '@/components/extras/MapContainer.vue';
import mapboxgl from 'mapbox-gl';
import { flushPromises } from '@vue/test-utils';
import { getValueFromFirebase } from '@/firebase';
import { reportError } from '@/telemetry';

vi.mock('mapbox-gl', () => {
    const mapMock = {
        on: vi.fn(),
        flyTo: vi.fn(),
        remove: vi.fn(),
    };

    const markerMock = {
        setLngLat: vi.fn().mockReturnThis(),
        setPopup: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
        on: vi.fn(),
        remove: vi.fn(),
    };

    const popupMock = {
        setText: vi.fn().mockReturnThis(),
        setHTML: vi.fn().mockReturnThis(),
    };

    return {
        default: {
            supported: vi.fn(() => true),
            Map: vi.fn(function () {
                return mapMock;
            }),
            Marker: vi.fn(function () {
                return markerMock;
            }),
            Popup: vi.fn(function () {
                return popupMock;
            }),
        },
    };
});

vi.mock('@/telemetry', () => ({
    reportError: vi.fn(),
}));

vi.mock('@/firebase', () => ({
    getValueFromFirebase: vi.fn(() =>
        Promise.resolve([{ token: 'fake-mapbox-token' }]),
    ),
}));

describe('MapContainer.vue', () => {
    let wrapper;
    let store;

    beforeEach(async () => {
        vi.clearAllMocks();
        mapboxgl.supported.mockReturnValue(true);
        store = createStore({
            modules: {
                map: {
                    namespaced: true,
                    state: () => ({
                        userCurrentLocation: [77.6, 12.9],
                        filteredSpots: [],
                    }),
                    getters: {
                        getMapConfig: () => ({
                            container: 'map',
                            style: 'mapbox://styles/mapbox/streets-v11',
                            center: [77.6, 12.9],
                            zoom: 11,
                        }),
                        getNewMapCenter: () => [77.6, 12.9],
                        getUserLocation: () => [77.9, 12.9],
                    },
                    mutations: {
                        'update-map-config': vi.fn(),
                        'setFilteredSpots'(state, spots) {
                            state.filteredSpots = spots;
                        },
                    },
                    actions: {
                        updateUsersCurrentLocation: vi.fn(),
                        updateZoomValue: vi.fn(),
                    },
                },
            },
        });

        wrapper = mount(MapContainer, {
            global: {
                plugins: [store],
            },
            props: {
                drag: false,
                zoom: 11,
            },
        });

        await flushPromises();
        await wrapper.vm.$nextTick();
    });

    afterEach(() => {
        wrapper?.unmount();
        vi.clearAllMocks();
    });

    it('renders map container', () => {
        expect(wrapper.find('#map').exists()).toBe(true);
    });

    it('sets map access token from firebase', () => {
        expect(wrapper.vm.accessToken).toBe('fake-mapbox-token');
    });

    it('initializes mapbox map', () => {
        expect(mapboxgl.Map).toHaveBeenCalled();
    });

    it('uses the component container element', () => {
        expect(mapboxgl.Map.mock.calls[0][0].container).toBe(
            wrapper.vm.$refs.mapContainer,
        );
    });

    it('falls back when WebGL is unavailable', async () => {
        mapboxgl.supported.mockReturnValue(false);
        mapboxgl.Map.mockClear();
        wrapper.vm.map = null;
        wrapper.vm.mapUnavailable = false;

        expect(() => wrapper.vm.renderMap()).not.toThrow();
        expect(mapboxgl.Map).not.toHaveBeenCalled();
        expect(wrapper.vm.mapUnavailable).toBe(true);
        await wrapper.vm.$nextTick();
        expect(wrapper.text()).toContain('Map is unavailable');
    });

    it('handles mapbox initialization errors', async () => {
        mapboxgl.Map.mockImplementationOnce(function () {
            throw new Error('Failed to initialize WebGL.');
        });
        wrapper.vm.map = null;
        wrapper.vm.mapUnavailable = false;

        expect(() => wrapper.vm.renderMap()).not.toThrow();
        expect(wrapper.vm.mapUnavailable).toBe(true);
        await wrapper.vm.$nextTick();
        expect(wrapper.text()).toContain('Map is unavailable');
    });

    it('calls updateMarkers when filteredSpots changes', async () => {
        const spy = vi.spyOn(wrapper.vm, 'updateMarkers');

        store.commit('map/setFilteredSpots', [
            {
                ID: '1',
                Name: 'Test Spot',
                Address: 'Test Address',
                Lat: 12.9,
                Long: 77.6,
                Rate: 100,
                Distance: 1,
            },
        ]);

        await wrapper.vm.$nextTick();

        expect(spy).toHaveBeenCalled();
    });

    it('recenterMap flies map and moves marker', () => {
        wrapper.vm.map = { flyTo: vi.fn() };
        wrapper.vm.marker = { setLngLat: vi.fn() };

        const center = [77.6, 12.9];
        wrapper.vm.recenterMap(center);

        expect(wrapper.vm.map.flyTo).toHaveBeenCalledWith({ center });
        expect(wrapper.vm.marker.setLngLat).toHaveBeenCalledWith(center);
    });

    it('getPsPopup returns popup instance', () => {
        const popup = wrapper.vm.getPsPopup({
            ID: 'spot1',
            Name: 'Test',
            Address: 'Test Address',
            Lat: 12.9,
            Long: 77.6,
            SlotsAvailable: true,
            Distance: 1,
            Rate: 200,
        });

        expect(popup).toBeDefined();
    });

    it('registers a styleimagemissing handler on the map', () => {
        expect(wrapper.vm.map.on).toHaveBeenCalledWith(
            'styleimagemissing',
            expect.any(Function),
        );
    });

    it('removes the map instance on unmount', () => {
        const map = wrapper.vm.map;

        wrapper.unmount();
        wrapper = null; // avoid double-unmount in afterEach

        expect(map.remove).toHaveBeenCalled();
    });

    describe('when unmounted before the token arrives', () => {
        let resolveToken;

        const mountAndUnmount = () => {
            const stale = mount(MapContainer, {
                global: { plugins: [store] },
                props: { drag: false, zoom: 11 },
            });
            stale.unmount();
        };

        const clearTokenCookie = () => {
            document.cookie =
                'mapAccessToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        };

        beforeEach(() => {
            wrapper.unmount();
            wrapper = null;
            vi.clearAllMocks();
            clearTokenCookie();
            getValueFromFirebase.mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveToken = resolve;
                    }),
            );
        });

        afterEach(() => {
            clearTokenCookie();
        });

        it('does not report "Map container not found"', async () => {
            mountAndUnmount();

            resolveToken([{ token: 'late-token' }]);
            await flushPromises();

            expect(reportError).not.toHaveBeenCalled();
            expect(mapboxgl.Map).not.toHaveBeenCalled();
        });

        it("does not draw into another instance's #map", async () => {
            // The next page's map, already in the DOM with the same id.
            const otherMap = document.createElement('div');
            otherMap.id = 'map';
            document.body.appendChild(otherMap);

            try {
                mountAndUnmount();

                resolveToken([{ token: 'late-token' }]);
                await flushPromises();

                expect(mapboxgl.Map).not.toHaveBeenCalled();
            } finally {
                otherMap.remove();
            }
        });
    });
});
