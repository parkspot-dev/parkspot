import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import TemplateSearchPortal from '@/components/templates/TemplateSearchPortal.vue';
import { MAX_REGISTERED_REQUESTS } from '@/constant/constant';

describe('TemplateSearchPortal.vue', () => {
    let store;
    let wrapper;

    let extractExpiringRequests;
    let extractRequestsByAgentName;
    let extractRequestsByStatus;
    let resetFilterParkingRequests;

    const parkingRequests = [
        {
            ID: 1,
            Name: 'dev',
            Mobile: '9999999999',
            EmailID: 'dev@test.com',
            City: 'Delhi',
            Agent: 'dev',
            Priority: 2,
            Status: 1,
            CreatedAt: '2024-01-01T10:00:00Z',
            UpdatedAt: '2024-01-01T12:00:00Z',
            NextCall: '2024-01-02T10:00:00Z',
            Latitude: 28.6139,
            Longitude: 77.209,
            Comments: '',
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();

        extractExpiringRequests = vi.fn();
        extractRequestsByAgentName = vi.fn();
        extractRequestsByStatus = vi.fn();
        resetFilterParkingRequests = vi.fn();

        store = createStore({
            modules: {
                searchPortal: {
                    namespaced: true,
                    state: () => ({
                        agentList: [{ id: 1, name: 'dev' }],
                        expiringRequestsCount: 1,
                        filteredParkingRequests: parkingRequests,
                    }),
                    actions: {
                        extractExpiringRequests,
                        extractRequestsByAgentName,
                        extractRequestsByStatus,
                        resetFilterParkingRequests,
                    },
                },
                user: {
                    namespaced: true,
                    state: () => ({
                        isAdmin: true,
                        userProfile: { FullName: 'dev' },
                    }),
                },
            },
        });

        wrapper = mount(TemplateSearchPortal, {
            props: {
                parkingRequests,
                isLoading: false,
                isSummary: true,
            },
            global: {
                plugins: [store],
                mocks: {
                    $route: { query: {} },
                },
                stubs: {
                    'AtomButton': {
                        template:
                            '<button class="atom-button" @click="$emit(\'click\')"><slot /></button>',
                    },
                    'AtomIcon': true,
                    'AtomInput': true,
                    'AtomTextarea': true,
                    'VueDatePicker': {
                        props: {
                            autoApply: Boolean,
                            enableTimePicker: Boolean,
                            format: Function,
                            modelValue: [Date, Array],
                            range: [Boolean, Object],
                            placeholder: String,
                            teleport: [Boolean, String, Object],
                        },
                        template: `
                            <div
                                class="vue-date-picker-stub"
                                :data-range="String(Boolean(range))"
                                :data-auto-apply="String(autoApply)"
                                :data-teleport="String(teleport)"
                            />
                        `,
                    },
                    'AtomSelectInput': true,
                    'SelectInput': true,
                    'FilterDropdown': true,
                    'MobileView': true,
                    'b-field': {
                        template: '<div class="field"><slot /></div>',
                    },
                    'b-table': {
                        template: '<div><slot /></div>',
                    },
                    'b-table-column': {
                        template: `
                          <div>
                            <slot
                              :row="{
                                ID: 1,
                                Name: 'dev',
                                Mobile: '9999999999',
                                EmailID: 'dev@test.com',
                                City: 'Delhi',
                                Agent: 'dev',
                                Priority: 2,
                                Status: 1,
                                IsExpiring: false,
                                CreatedAt: '2024-01-01T10:00:00Z',
                                UpdatedAt: '2024-01-01T12:00:00Z',
                                NextCall: '2024-01-02T10:00:00Z',
                                Latitude: 28.6139,
                                Longitude: 77.209,
                                Comments: ''
                              }"
                              :filters="{ Agent: '', Status: '' }"
                            />
                          </div>
                        `,
                    },
                },
            },
        });
    });

    afterEach(() => {
        wrapper?.unmount();
    });

    it('renders search portal layout', () => {
        expect(wrapper.find('.search-portal-wrapper').exists()).toBe(true);
    });

    it('shows expiring requests banner', () => {
        expect(wrapper.text()).toContain('expiring requests');
    });

    it('renders summary button when enabled', () => {
        expect(wrapper.find('.summary').exists()).toBe(true);
        expect(wrapper.find('.atom-button').exists()).toBe(true);
    });

    it('toggles summary section on button click', async () => {
        expect(wrapper.vm.summary.show).toBe(false);

        await wrapper.vm.showSummary();
        await flushPromises();
        expect(wrapper.vm.summary.show).toBe(true);

        await wrapper.vm.showSummary();
        await flushPromises();
        expect(wrapper.vm.summary.show).toBe(false);
    });

    it('applies expiring filter when banner is clicked', async () => {
        await wrapper.vm.handleExpiringRequests();
        await flushPromises();

        expect(resetFilterParkingRequests).toHaveBeenCalled();
        expect(extractExpiringRequests).toHaveBeenCalled();
        expect(wrapper.vm.filters.isExpiring).toBe(true);
    });

    it('applies agent filter', async () => {
        await wrapper.vm.handleAgentFilter('dev');
        await flushPromises();

        expect(resetFilterParkingRequests).toHaveBeenCalled();
        expect(extractRequestsByAgentName).toHaveBeenCalledWith(
            expect.any(Object),
            'dev',
        );
    });

    it('applies status filter', async () => {
        await wrapper.vm.handleStatusFilter('Registered');
        await flushPromises();

        expect(resetFilterParkingRequests).toHaveBeenCalled();
        expect(extractRequestsByStatus).toHaveBeenCalledWith(
            expect.any(Object),
            1,
        );
    });

    it('applyFilters applies all active filters', async () => {
        await wrapper.setData({
            filters: {
                Agent: 'dev',
                Status: 'Registered',
                UpdatedAt: null,
                isExpiring: true,
            },
        });

        await wrapper.vm.applyFilters();
        await flushPromises();
        expect(resetFilterParkingRequests).toHaveBeenCalled();
        expect(extractExpiringRequests).toHaveBeenCalled();
        expect(extractRequestsByAgentName).toHaveBeenCalled();
        expect(extractRequestsByStatus).toHaveBeenCalled();
    });

    it('removeExpiringFilter clears expiring filter', async () => {
        await wrapper.setData({
            filters: { ...wrapper.vm.filters, isExpiring: true },
        });
        await wrapper.vm.removeExpiringFilter();
        await flushPromises();
        expect(wrapper.vm.filters.isExpiring).toBe(false);
        expect(resetFilterParkingRequests).toHaveBeenCalled();
    });

    it('removeAgentFilter clears agent filter', async () => {
        await wrapper.setData({
            filters: { ...wrapper.vm.filters, Agent: 'dev' },
        });

        await wrapper.vm.removeAgentFilter();
        await flushPromises();
        expect(wrapper.vm.filters.Agent).toBe('');
        expect(resetFilterParkingRequests).toHaveBeenCalled();
    });

    it('removeStatusFilter clears status filter', async () => {
        await wrapper.setData({
            filters: { ...wrapper.vm.filters, Status: 'Registered' },
        });
        await wrapper.vm.removeStatusFilter();
        await flushPromises();
        expect(wrapper.vm.filters.Status).toBe('');
        expect(resetFilterParkingRequests).toHaveBeenCalled();
    });

    it('getPriority returns correct labels', () => {
        expect(wrapper.vm.getPriority(1)).toBe('Low');
        expect(wrapper.vm.getPriority(2)).toBe('Medium');
        expect(wrapper.vm.getPriority(3)).toBe('High');
    });

    it('emits updateRequest when agent is updated', async () => {
        await wrapper.vm.onAgentUpdate(parkingRequests[0], 1);
        await flushPromises();
        const emitted = wrapper.emitted('updateRequest');
        expect(emitted).toBeTruthy();
        expect(emitted[0][0].Agent).toBe('dev');
    });

    it('emits updateRequest when status is updated', async () => {
        await wrapper.vm.onStatusUpdate(parkingRequests[0], 2);
        await flushPromises();
        const payload = wrapper.emitted('updateRequest').at(-1)[0];
        expect(payload.Status).toBe(2);
    });

    it('handles status as a string in onStatusUpdate', async () => {
        await wrapper.vm.onStatusUpdate(parkingRequests[0], 'Processing');
        await flushPromises();
        const payload = wrapper.emitted('updateRequest').at(-1)[0];
        expect(payload.Status).toBe(2);
    });

    it('emits updateRequest when date is updated via onDateUpdate', async () => {
        await wrapper.vm.onDateUpdate(parkingRequests[0], '2024-05-01');
        await flushPromises();
        const payload = wrapper.emitted('updateRequest').at(-1)[0];
        expect(payload.NextCall).toBe('2024-05-01');
    });

    it('updates latitude and longitude correctly', async () => {
        await wrapper.vm.updateLatLng(
            parkingRequests[0],
            '28.700000,77.300000',
        );
        await flushPromises();
        const payload = wrapper.emitted('updateRequest').at(-1)[0];
        expect(payload.Latitude).toBeCloseTo(28.7);
        expect(payload.Longitude).toBeCloseTo(77.3);
    });

    it('ignores an invalid latlng value instead of crashing', async () => {
        await wrapper.vm.updateLatLng(parkingRequests[0], 'invalid');

        expect(wrapper.emitted('updateRequest')).toBeFalsy();
    });

    it('stores old comments safely', () => {
        wrapper.vm.storeOldComment({ Comments: 'old comment' });
        expect(wrapper.vm.oldComments).toBe('old comment');
    });

    describe('onCommentUpdate', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2024-03-05T10:00:00Z'));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('appends new comment to old comment with date suffix and emits updateRequest', async () => {
            const row = { ID: 1, Comments: '' };

            await wrapper.vm.onCommentUpdate(row, 'Old comment', 'New comment');
            await flushPromises();

            expect(row.Comments).toBe('Old comment\nNew comment [5/03]');
            const emitted = wrapper.emitted('updateRequest');
            expect(emitted).toBeTruthy();
            expect(emitted.at(-1)[0]).toBe(row);
        });

        it('pads single-digit month with a leading zero', async () => {
            const row = { ID: 2, Comments: '' };

            await wrapper.vm.onCommentUpdate(row, '', 'Comment');
            await flushPromises();

            expect(row.Comments).toBe('\nComment [5/03]');
        });

        it('does not emit or mutate row when new comment is empty', async () => {
            const row = { ID: 3, Comments: 'unchanged' };

            await wrapper.vm.onCommentUpdate(row, 'Old comment', '');
            await flushPromises();

            expect(row.Comments).toBe('unchanged');
            expect(wrapper.emitted('updateRequest')).toBeFalsy();
        });

        it('resets popup, newComment, oldComments and per-row draft after update', async () => {
            const row = { ID: 4, Comments: '' };
            await wrapper.setData({
                isOpen: true,
                newComment: 'draft',
                oldComments: 'Old comment',
                newCommentMap: { 4: 'draft comment' },
            });

            await wrapper.vm.onCommentUpdate(row, 'Old comment', 'New comment');
            await flushPromises();

            expect(wrapper.vm.isOpen).toBe(false);
            expect(wrapper.vm.newComment).toBe('');
            expect(wrapper.vm.oldComments).toBe('');
            expect(wrapper.vm.newCommentMap[row.ID]).toBe('');
        });
    });

    it('opens connect popup with selected row', async () => {
        await wrapper.vm.onConnect(parkingRequests[0]);
        await flushPromises();
        expect(wrapper.vm.isOpen).toBe(true);
        expect(wrapper.vm.selectedRow.ID).toBe(1);
    });

    it('switches desktop and mobile view correctly', async () => {
        await wrapper.setData({
            windowWidth: 1200,
            isMobileDevice: false,
        });
        expect(wrapper.vm.isDesktopView).toBe(true);
        await wrapper.setData({
            windowWidth: 500,
        });
        expect(wrapper.vm.isDesktopView).toBe(false);
    });

    it('formatDate formats date to YYYY-MM-DD', () => {
        expect(wrapper.vm.formatDate('2024-01-15T10:00:00Z')).toBe(
            '2024-01-15',
        );
    });

    it('places a range date picker with the other filters', () => {
        const dateFilter = wrapper.find(
            '.filters-group .updated-date-filter .vue-date-picker-stub',
        );

        expect(dateFilter.exists()).toBe(true);
        expect(dateFilter.attributes('data-range')).toBe('true');
        expect(dateFilter.attributes('data-auto-apply')).toBe('true');
    });

    it('teleports the table row date picker outside the table overflow', () => {
        const datePicker = wrapper.find(
            '.status-column .vue-date-picker-stub',
        );

        expect(datePicker.exists()).toBe(true);
        expect(datePicker.attributes('data-teleport')).toBe('true');
    });

    it('filters requests inclusively by UpdatedAt date range and clears it', () => {
        const testRequests = [
            { ID: 1, UpdatedAt: '2024-01-01T12:00:00Z' },
            { ID: 2, UpdatedAt: '2024-01-05T12:00:00Z' },
            { ID: 3, UpdatedAt: '2024-01-06T12:00:00Z' },
        ];
        store.state.searchPortal.filteredParkingRequests = testRequests;

        wrapper.vm.handleUpdatedAtFilter([
            new Date('2024-01-01T12:00:00.000Z'),
            new Date('2024-01-05T12:00:00.000Z'),
        ]);

        expect(wrapper.vm.filters.UpdatedAt).toEqual([
            '2024-01-01',
            '2024-01-05',
        ]);
        expect(
            new URLSearchParams(window.location.search).get('updatedAtStart'),
        ).toBe('2024-01-01');
        expect(
            new URLSearchParams(window.location.search).get('updatedAtEnd'),
        ).toBe('2024-01-05');
        expect(
            wrapper.vm.filteredParkingRequestsByDate.map((request) => request.ID),
        ).toEqual([1, 2]);

        wrapper.vm.handleUpdatedAtFilter(null);

        expect(wrapper.vm.filters.UpdatedAt).toBeNull();
        const searchParams = new URLSearchParams(window.location.search);
        expect(searchParams.has('updatedAtStart')).toBe(false);
        expect(searchParams.has('updatedAtEnd')).toBe(false);
        expect(wrapper.vm.filteredParkingRequestsByDate).toEqual(testRequests);
    });

    it('getLatLng returns lat,lng string', () => {
        expect(wrapper.vm.getLatLng(28.6, 77.2)).toBe('28.6,77.2');
    });

    it('emits toSrp event with latitude and longitude', async () => {
        await wrapper.vm.toSrp(28.6, 77.2);
        await flushPromises();
        const emitted = wrapper.emitted('toSrp');
        expect(emitted).toBeTruthy();
        expect(emitted[0]).toEqual([28.6, 77.2]);
    });

    it('has correct initial filter state', () => {
        expect(wrapper.vm.filters).toEqual({
            Agent: '',
            Status: '',
            UpdatedAt: null,
            isExpiring: false,
        });
    });

    it('updates summary correctly for high/medium/low priority and today/yesterday dates', () => {
        const todayStr = new Date().toISOString();
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayStr = yesterdayDate.toISOString();

        const testRequests = [
            { Priority: 3, Status: 1, Agent: 'dev', CreatedAt: todayStr },
            { Priority: 2, Status: 2, Agent: 'dev', CreatedAt: yesterdayStr },
            {
                Priority: 1,
                Status: 3,
                Agent: 'admin',
                CreatedAt: '2020-01-01T00:00:00Z',
            },
        ];

        wrapper.vm.updateSummary(testRequests);

        expect(wrapper.vm.summary.high).toBe(1);
        expect(wrapper.vm.summary.medium).toBe(1);
        expect(wrapper.vm.summary.low).toBe(1);
        expect(wrapper.vm.summary.today).toBe(1);
        expect(wrapper.vm.summary.yesterday).toBe(1);
    });

    it('triggers route query extraction when parkingRequests changes with route queries set', async () => {
        wrapper.vm.$route.query = {
            isExpiring: 'true',
            agent: 'dev',
            status: '1',
        };

        await wrapper.setProps({ parkingRequests: [...parkingRequests] });
        await flushPromises();

        expect(extractExpiringRequests).toHaveBeenCalled();
        expect(extractRequestsByAgentName).toHaveBeenCalledWith(
            expect.any(Object),
            'dev',
        );
        expect(extractRequestsByStatus).toHaveBeenCalledWith(
            expect.any(Object),
            1,
        );
    });

    it('returns true if nextCall is in the past and false if in the future', () => {
        const pastDate = new Date(Date.now() - 10000).toISOString();
        const futureDate = new Date(Date.now() + 10000).toISOString();
        expect(wrapper.vm.isCallDelayed(pastDate)).toBe(true);
        expect(wrapper.vm.isCallDelayed(futureDate)).toBe(false);
    });

    describe('isEmpty computed property', () => {
        it('returns false when filteredParkingRequests contains items', () => {
            expect(wrapper.vm.isEmpty).toBe(false);
        });

        it('returns true when filteredParkingRequests is empty', () => {
            store.state.searchPortal.filteredParkingRequests = [];
            expect(wrapper.vm.isEmpty).toBe(true);
        });

        it('returns true when filteredParkingRequests is null or undefined', () => {
            store.state.searchPortal.filteredParkingRequests = null;
            expect(wrapper.vm.isEmpty).toBe(true);
        });
    });

    describe('isAssignDisabled validation', () => {
        it(`disables assign to me when agent has ${MAX_REGISTERED_REQUESTS} or more registered requests`, async () => {
            const agentRequests = Array.from(
                { length: MAX_REGISTERED_REQUESTS },
                (_, i) => ({
                    ID: i + 1,
                    Agent: 'dev',
                    Status: 1,
                }),
            );
            await wrapper.setProps({ parkingRequests: agentRequests });
            expect(wrapper.vm.isAssignDisabled).toBe(true);
        });

        it(`enables assign to me when agent has fewer than ${MAX_REGISTERED_REQUESTS} registered requests`, async () => {
            const agentRequests = Array.from(
                { length: MAX_REGISTERED_REQUESTS - 1 },
                (_, i) => ({
                    ID: i + 1,
                    Agent: 'dev',
                    Status: 1,
                }),
            );
            await wrapper.setProps({ parkingRequests: agentRequests });
            expect(wrapper.vm.isAssignDisabled).toBe(false);
        });

        it('re-enables assign to me when a request status changes from Registered (1) to Processing (2)', async () => {
            const agentRequests = Array.from(
                { length: MAX_REGISTERED_REQUESTS },
                (_, i) => ({
                    ID: i + 1,
                    Agent: 'dev',
                    Status: 1,
                }),
            );
            await wrapper.setProps({ parkingRequests: agentRequests });
            expect(wrapper.vm.isAssignDisabled).toBe(true);

            agentRequests[0].Status = 2;
            await wrapper.setProps({ parkingRequests: [...agentRequests] });
            expect(wrapper.vm.isAssignDisabled).toBe(false);
        });
    });
});
