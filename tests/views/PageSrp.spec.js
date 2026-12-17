import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createStore } from 'vuex';
import PageSrp from '@/views/PageSrp.vue';

const MOCK_PAGE_TITLE = { SEARCH: 'Search Page | ' };
const MOCK_SPOTS = [{ ID: 1, name: 'Bangalore Spot 1' }];
const MOCK_LOCATION_DETAILS = {
    locDetails: { locName: 'Bangalore' },
    lnglat: [77.5946, 12.9716], 
};
const MOCK_COORDINATE_STRING = '12.9716,77.5946'; 
const EXPECTED_MAP_CONFIG_COORDS = [77.5946, 12.9716]; 

vi.mock('@/includes/LatLng', () => ({
    getCoordinate: vi.fn((str) => {
        if (str === MOCK_COORDINATE_STRING) return [12.9716, 77.5946];
        if (str === MOCK_LOCATION_DETAILS.lnglat.toString()) return [77.5946, 12.9716];
        return [0, 0];
    }),
}));

const mockRouterPush = vi.fn();
const mockRouterResolve = vi.fn(() => ({ href: '/spot/1' }));

let store;
let wrapper;

const actions = {
    srpCall: vi.fn().mockResolvedValue(),
    updateCenterSrp: vi.fn().mockResolvedValue(),
    updateSrpResults: vi.fn().mockResolvedValue(),
};

const mutations = {
    'update-map-center': vi.fn(),
    'update-map-config': vi.fn().mockResolvedValue(),
    'update-paginated-srp-data': vi.fn(),
};

const initializeStore = (emptyResults = false) => {
    store = createStore({
        modules: {
            map: {
                namespaced: true,
                state: {
                    srpResults: emptyResults ? [] : MOCK_SPOTS,
                    filteredSrpResults: emptyResults ? [] : MOCK_SPOTS,
                },
                getters: {
                    getPaginateSrpResults: () => MOCK_SPOTS,
                    getTotalPages: () => 5,
                    getLocDetails: () => MOCK_LOCATION_DETAILS,
                },
                actions,
                mutations,
            },
        },
    });
};

const stubComponents = {
    TemplateSrp: {
        props: ['spots', 'totals', 'currentPage', 'reRender'],
        template: "<div class='template-srp-stub'><slot /></div>",
    },
    TemplateError: {
        props: ['msg'],
        template: "<div class='template-error-stub'>{{ msg }}</div>",
    },
    LoaderModal: {
        template: "<div class='loader-modal-stub'></div>",
    },
};

const mountComponent = async (routeQuery = {}, emptyResults = false) => {
    initializeStore(emptyResults);
    const w = mount(PageSrp, {
        global: {
            plugins: [store],
            stubs: stubComponents,
            mocks: {
                $route: {
                    name: 'srp',
                    params: { location: 'Bangalore' },
                    query: { latlng: MOCK_COORDINATE_STRING, ...routeQuery },
                },
                $router: {
                    push: mockRouterPush,
                    resolve: mockRouterResolve,
                },
            },
            provide: { PAGE_TITLE: MOCK_PAGE_TITLE },
        },
    });
    await flushPromises(); 
    return w;
};

describe('PageSrp.vue - Bangalore SRP View', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.defineProperty(window, 'location', {
            value: {
                search: `?latlng=${MOCK_COORDINATE_STRING}`,
                href: `http://localhost/search?latlng=${MOCK_COORDINATE_STRING}`,
            },
            writable: true,
            configurable: true,
        });
        vi.spyOn(window, 'open').mockImplementation(() => {});
    });

    afterEach(() => {
        if (wrapper) wrapper.unmount();
    });

    it('renders LoaderModal when isLoading is true', async () => {
        wrapper = await mountComponent({}, true);
        wrapper.vm.isLoading = true;
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.loader-modal-stub').exists()).toBe(true);
    });

    it('renders TemplateSrp when results are available', async () => {
        wrapper = await mountComponent();
        wrapper.vm.isLoading = false;
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.template-srp-stub').exists()).toBe(true);
    });

    it('renders TemplateError when srpResults is empty and not loading', async () => {
        wrapper = await mountComponent({}, true);
        wrapper.vm.isLoading = false;
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.template-srp-stub').exists()).toBe(false);
        expect(wrapper.find('.template-error-stub').exists()).toBe(true);
        expect(wrapper.find('.template-error-stub').text()).toBe(
            'We are not here yet, but we will be coming to this area soon!',
        );
    });

    it('updates map config and calls srpCall on mount', async () => {
        wrapper = await mountComponent();
        expect(mutations['update-map-config']).toHaveBeenCalledWith(
            expect.anything(),
            EXPECTED_MAP_CONFIG_COORDS
        );
        expect(actions.srpCall).toHaveBeenCalled();
        expect(wrapper.vm.isLoading).toBe(false);
    });

    it('redirects to error page if srpCall fails', async () => {
        actions.srpCall.mockRejectedValueOnce('SERVER_ERROR');
        wrapper = await mountComponent();
        expect(mockRouterPush).toHaveBeenCalledWith({
            name: 'error',
            params: { msg: 'SERVER_ERROR' },
            replace: true,
        });
    });

    it('handles onPageChange by updating paginated data', async () => {
        wrapper = await mountComponent();
        wrapper.vm.onPageChange(2);
        await flushPromises();
        expect(mutations['update-paginated-srp-data']).toHaveBeenCalledWith(expect.anything(), 2);
        expect(actions.updateCenterSrp).toHaveBeenCalled();
        expect(wrapper.vm.currentPage).toBe(2);
    });

    it('navigates to new srp route on flyToSrp', async () => {
        wrapper = await mountComponent();
        wrapper.vm.flyToSrp();
        await flushPromises();
        expect(mockRouterPush).toHaveBeenCalledWith(expect.objectContaining({
            name: 'srp',
            params: { location: 'Bangalore' }
        }));
    });

    it('does not navigate or throw when no location has been selected', async () => {
        store = createStore({
            modules: {
                map: {
                    namespaced: true,
                    state: {
                        srpResults: MOCK_SPOTS,
                        filteredSrpResults: MOCK_SPOTS,
                    },
                    getters: {
                        getPaginateSrpResults: () => MOCK_SPOTS,
                        getTotalPages: () => 5,
                        getLocDetails: () => ({ locDetails: null, lnglat: null }),
                    },
                    actions,
                    mutations,
                },
            },
        });
        wrapper = mount(PageSrp, {
            global: {
                plugins: [store],
                stubs: stubComponents,
                mocks: {
                    $route: {
                        name: 'srp',
                        params: { location: 'Bangalore' },
                        query: { latlng: MOCK_COORDINATE_STRING },
                    },
                    $router: { push: mockRouterPush, resolve: mockRouterResolve },
                },
                provide: { PAGE_TITLE: MOCK_PAGE_TITLE },
            },
        });
        await flushPromises();
        mockRouterPush.mockClear();

        expect(() => wrapper.vm.flyToSrp()).not.toThrow();
        await flushPromises();
        expect(mockRouterPush).not.toHaveBeenCalled();
    });

    it('opens spot details in a new window', async () => {
        wrapper = await mountComponent();
        wrapper.vm.spotDetails(101);
        expect(mockRouterResolve).toHaveBeenCalledWith(expect.objectContaining({
            params: { spotId: 101 }
        }));
        expect(window.open).toHaveBeenCalledWith('/spot/1');
    });

    it('dispatches updateSrpResults on filter change', async () => {
        wrapper = await mountComponent();
        const filter = { key: 'rent', value: '5000' };
        wrapper.vm.onFilter(filter);
        expect(actions.updateSrpResults).toHaveBeenCalledWith(expect.anything(), filter);
    });

    // Phase 2.5 regression — see
    // ssg-research/04-integration-plan.md § Phase 2.5. Before the fix
    // `this.title` was undefined, the metaInfo template resolved to
    // `'ParkSpot | '` (trailing pipe + space), and Google SERP picked
    // it up. Both branches below MUST emit a meaningful, branded title.
    describe('Phase 2.5: SEO title hygiene', () => {
        const mountWithLocation = async (location) => {
            initializeStore();
            const w = mount(PageSrp, {
                global: {
                    plugins: [store],
                    stubs: stubComponents,
                    mocks: {
                        $route: {
                            name: 'srp',
                            params: location === undefined
                                ? {}
                                : { location },
                            query: { latlng: MOCK_COORDINATE_STRING },
                        },
                        $router: {
                            push: mockRouterPush,
                            resolve: mockRouterResolve,
                        },
                    },
                },
            });
            await flushPromises();
            return w;
        };

        it('composes a route-aware branded title when location param exists', async () => {
            wrapper = await mountComponent();
            expect(wrapper.vm.title).toBe('Car Parking near Bangalore | ParkSpot');
        });

        // Mapbox `place_name` is comma-separated and verbose
        // (city + region + postcode + country). The watcher must
        // keep only the most-specific segment so the rendered title
        // stays under Google's ~60-char SERP truncation point and
        // doesn't visually swamp the browser tab.
        it('uses only the first comma-segment of a Mapbox place_name', async () => {
            const w = await mountWithLocation(
                'Indiranagar, Bengaluru, Karnataka 560038, India',
            );
            expect(w.vm.title).toBe('Car Parking near Indiranagar | ParkSpot');
            w.unmount();
        });

        it('trims whitespace around the first segment', async () => {
            const w = await mountWithLocation(
                '   Banjara Hills   ,   Hyderabad, Telangana',
            );
            expect(w.vm.title).toBe(
                'Car Parking near Banjara Hills | ParkSpot',
            );
            w.unmount();
        });

        it('keeps single-segment names intact (no spurious truncation)', async () => {
            const w = await mountWithLocation('Bengaluru');
            expect(w.vm.title).toBe('Car Parking near Bengaluru | ParkSpot');
            w.unmount();
        });

        it('falls back to the generic headline when location is missing', async () => {
            const w = await mountWithLocation(undefined);
            expect(w.vm.title).toBe('Search Results | ParkSpot');
            // Defence-in-depth: the title MUST NOT be an orphan
            // `'ParkSpot | '` no matter how this component is mounted.
            expect(w.vm.title).not.toMatch(/\|\s*$/);
            w.unmount();
        });

        it('falls back when the first segment is empty (leading-comma input)', async () => {
            // Pathological but worth covering: a leading comma would
            // make split()[0] === '', which the watcher must treat
            // the same as a missing location rather than emitting
            // 'Car Parking near  | ParkSpot'.
            const w = await mountWithLocation(', Bengaluru, India');
            expect(w.vm.title).toBe('Search Results | ParkSpot');
            expect(w.vm.title).not.toMatch(/near\s+\|/);
            w.unmount();
        });

        it('never lets metaInfo() return an orphan-prone shape', async () => {
            wrapper = await mountComponent();
            const meta = wrapper.vm.$options.metaInfo.call(wrapper.vm);
            expect(meta.titleTemplate).toBeUndefined();
            expect(typeof meta.title).toBe('string');
            expect(meta.title.trim()).not.toBe('');
            expect(meta.title).not.toMatch(/\|\s*$/);
        });
    });
});