import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import PageSearchPortal from '@/views/PageSearchPortal.vue';
import { mayaClient } from '@/services/api';
import { sanitizeMobile } from '@/utils/sanitizeMobile';

vi.mock('@/services/api', () => ({
    mayaClient: {
        patch: vi.fn(),
    },
}));

const createStoreMock = (stateOverrides = {}) =>
    createStore({
        modules: {
            searchPortal: {
                namespaced: true,
                state: () => ({
                    activeTab: 0,
                    SOLatLngInput: '',
                    searchMobile: '',
                    parkingRequests: [],
                    interestedVOList: [],
                    loading: false,
                    hasError: false,
                    errorMessage: '',
                    ...stateOverrides.searchPortal,
                }),
                actions: {
                    updateActiveTab: vi.fn(),
                    resetError: vi.fn(),
                    getAgents: vi.fn(),
                    getParkingRequests: vi.fn(),
                    getInterestedVO: vi.fn(),
                    updateMobileInput: vi.fn(),
                    updateSOLatLngInput: vi.fn(),
                },
            },
            user: {
                namespaced: true,
                state: () => ({
                    isAdmin: true,
                    isAgent: true,
                    isAuthReady: true,
                    userProfile: { FullName: 'Dev Shrivastav' },
                    ...stateOverrides.user,
                }),
                actions: {
                    getUserProfile: vi.fn(),
                },
            },
            app: {
                namespaced: true,
                state: () => ({ agents: [] }),
                actions: {
                    getAgents: vi.fn(),
                },
            },
        },
    });

const mountPage = (store, mocks = {}) =>
    mount(PageSearchPortal, {
        global: {
            plugins: [store],
            stubs: {
                'b-tabs': { template: '<div><slot /></div>' },
                'b-tab-item': { template: '<div><slot /></div>' },
                'TemplateSearchPortal': true,
                'MoleculeSearchBox': true,
            },
            mocks: {
                $router: {
                    push: vi.fn(),
                    resolve: () => ({ href: '/srp' }),
                },
                $route: {
                    path: '/search-portal',
                    fullPath: '/search-portal',
                    query: {},
                },
                $buefy: {
                    dialog: { alert: vi.fn() },
                    toast: { open: vi.fn() },
                },
                ...mocks,
            },
        },
    });

describe('PageSearchPortal.vue', () => {
    let wrapper;
    let store;

    beforeEach(() => {
        store = createStoreMock();
        vi.clearAllMocks();
    });

    afterEach(() => {
        wrapper?.unmount();
        vi.unstubAllGlobals();
    });

    it('renders search portal root', () => {
        wrapper = mountPage(store);
        expect(wrapper.find('.search-portal-root').exists()).toBe(true);
    });

    it('waits for auth and role before loading internal data', async () => {
        store = createStoreMock({
            user: { isAuthReady: false, isAgent: false },
        });
        const dispatch = vi.spyOn(store, 'dispatch');

        wrapper = mountPage(store);
        await flushPromises();

        expect(dispatch).not.toHaveBeenCalledWith(
            'searchPortal/getParkingRequests',
        );
        expect(dispatch).not.toHaveBeenCalledWith('app/getAgents');

        store.state.user.isAuthReady = true;
        store.state.user.isAgent = true;
        await wrapper.vm.$nextTick();
        await flushPromises();

        expect(dispatch).toHaveBeenCalledWith(
            'searchPortal/getParkingRequests',
            undefined,
        );
    });

    it('sanitizeMobile works correctly', () => {
        expect(sanitizeMobile('+91-9876543210')).toBe('9876543210');
        expect(sanitizeMobile('123')).toBe(null);
    });

    it('navigates for valid mobile number', () => {
        const push = vi.fn();
        wrapper = mountPage(store, { $router: { push } });
        wrapper.vm.searchRequestWithMobile('9876543210');
        expect(push).toHaveBeenCalled();
    });

    it('preserves existing filter params when adding default tab in created', () => {
        const push = vi.fn();
        wrapper = mountPage(store, {
            $router: { push },
            $route: {
                path: '/internal/search-portal',
                fullPath:
                    '/internal/search-portal?updatedAtStart=2026-12-01&updatedAtEnd=2026-12-05&agent=dev',
                query: {
                    updatedAtStart: '2026-12-01',
                    updatedAtEnd: '2026-12-05',
                    agent: 'dev',
                },
            },
        });

        expect(push).toHaveBeenCalledWith({
            path: '/internal/search-portal',
            query: {
                updatedAtStart: '2026-12-01',
                updatedAtEnd: '2026-12-05',
                agent: 'dev',
                tab: 'parking-request',
            },
        });
    });

    it('shows alert for invalid mobile number', () => {
        const alert = vi.fn();
        wrapper = mountPage(store, {
            $buefy: { dialog: { alert } },
        });

        wrapper.vm.searchRequestWithMobile('123');
        expect(alert).toHaveBeenCalled();
    });

    it('shows alert when hasError changes to true', async () => {
        const alert = vi.fn();
        wrapper = mountPage(store, {
            $buefy: { dialog: { alert } },
        });

        store.state.searchPortal.errorMessage = 'Some error';
        store.state.searchPortal.hasError = true;
        await wrapper.vm.$nextTick();
        expect(alert).toHaveBeenCalled();
    });

    it('updates route when activeTabView changes', async () => {
        const push = vi.fn();
        wrapper = mountPage(store, { $router: { push } });
        wrapper.vm.activeTabView = 1;
        await wrapper.vm.$nextTick();
        expect(push).toHaveBeenCalled();
    });

    it('handleConfirm navigates back', () => {
        const push = vi.fn();
        store = createStoreMock({
            searchPortal: {
                searchMobile: '9876543210',
                SOLatLngInput: '12,77',
            },
        });

        wrapper = mountPage(store, { $router: { push } });
        wrapper.vm.handleConfirm();
        expect(push).toHaveBeenCalled();
    });

    it('shows non-cancelable alert and reloads on both dialog actions when updateRequest fails', async () => {
        const alert = vi.fn();
        const originalLocation = window.location;
        const reloadMock = vi.fn();

        Object.defineProperty(window, 'location', {
            configurable: true,
            value: {
                ...originalLocation,
                reload: reloadMock,
            },
        });

        mayaClient.patch.mockResolvedValue({
            ErrorCode: 'ERR_001',
            DisplayMsg: 'Unable to update',
        });

        wrapper = mountPage(store, {
            $buefy: {
                dialog: { alert },
                toast: { open: vi.fn() },
            },
        });

        await wrapper.vm.updateRequest({ id: 1 });
        expect(alert).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Error',
                message: 'Unable to update',
                canCancel: false,
                onConfirm: expect.any(Function),
                onCancel: expect.any(Function),
            }),
        );

        const dialogConfig = alert.mock.calls[0][0];
        dialogConfig.onConfirm();
        dialogConfig.onCancel();
        expect(reloadMock).toHaveBeenCalledTimes(2);
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: originalLocation,
        });
    });

    it('sends an archive reason update through the production comments endpoint', async () => {
        const request = {
            ID: 17,
            Status: 6,
            Comments: 'archive reason : User is not responding [5/03]',
        };
        const toast = vi.fn();
        mayaClient.patch.mockResolvedValue({});
        wrapper = mountPage(store, {
            $buefy: {
                dialog: { alert: vi.fn() },
                toast: { open: toast },
            },
        });

        await wrapper.vm.updateRequest(request);

        expect(mayaClient.patch).toHaveBeenCalledWith(
            '/owner/request-comments',
            request,
        );
        expect(toast).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'is-success' }),
        );
    });
});
