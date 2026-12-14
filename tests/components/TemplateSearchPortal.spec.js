import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import TemplateSearchPortal from '@/components/templates/TemplateSearchPortal.vue';
import AtomSelectInput from '@/components/atoms/AtomSelectInput.vue';
import { MAX_REGISTERED_REQUESTS } from '@/constant/constant';
import { ParkingRequestStatus } from '@/constant/enums';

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

    const mountTemplate = (routeQuery = {}, propsOverrides = {}) =>
        mount(TemplateSearchPortal, {
            props: {
                parkingRequests,
                isLoading: false,
                isSummary: true,
                ...propsOverrides,
            },
            global: {
                plugins: [store],
                mocks: {
                    $route: { query: routeQuery },
                },
                stubs: {
                    'AtomButton': {
                        template: `
                            <button
                                class="atom-button"
                                @click="$emit('click'); $emit('btn-click')"
                            >
                                <slot />
                            </button>
                        `,
                    },
                    'AtomIcon': true,
                    'AtomInput': true,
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
                    'b-input': {
                        props: [
                            'modelValue',
                            'maxlength',
                            'placeholder',
                            'readonly',
                            'rows',
                        ],
                        emits: ['update:modelValue'],
                        template: `
                            <textarea
                                :value="modelValue"
                                :maxlength="maxlength"
                                :placeholder="placeholder"
                                :readonly="readonly"
                                :rows="rows"
                                @input="$emit('update:modelValue', $event.target.value)"
                            />
                        `,
                    },
                    'b-field': {
                        template: '<div class="b-field-stub"><slot /></div>',
                    },
                    'b-select': {
                        props: ['modelValue'],
                        emits: ['update:modelValue'],
                        data() {
                            return { selectedValue: this.modelValue };
                        },
                        watch: {
                            modelValue(value) {
                                this.selectedValue = value;
                            },
                        },
                        methods: {
                            onChange(event) {
                                const rawValue = event.target.value;
                                const value = Number.isNaN(Number(rawValue))
                                    ? rawValue
                                    : Number(rawValue);
                                this.selectedValue = value;
                                this.$emit('update:modelValue', value);
                            },
                        },
                        template: `
                            <select
                                :value="selectedValue"
                                @change="onChange"
                            >
                                <slot />
                            </select>
                        `,
                    },
                    'SelectInput': true,
                    'FilterDropdown': true,
                    'MobileView': true,
                    'b-modal': {
                        props: ['modelValue'],
                        template:
                            '<div v-if="modelValue" class="b-modal-stub"><slot /></div>',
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

    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState({}, '', '/');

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

        wrapper = mountTemplate();
    });

    afterEach(() => {
        wrapper?.unmount();
        window.history.replaceState({}, '', '/');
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

    it('reopens archive after the status select is used again following cancel', async () => {
        const getStatusSelect = () =>
            wrapper
                .findAllComponents(AtomSelectInput)
                .find((select) => select.props('modelValue') === 1);

        await wrapper.setData({ windowWidth: 1200, isMobileDevice: false });
        const initialSelect = getStatusSelect();
        expect(initialSelect).toBeTruthy();

        await initialSelect.find('select').setValue('6');
        expect(wrapper.vm.isReasonModalOpen).toBe(true);
        expect(wrapper.emitted('updateRequest')).toBeFalsy();

        const cancelButton = wrapper
            .findAll('.reason-modal-foot button')
            .find((button) => button.text() === 'Cancel');
        await cancelButton.trigger('click');

        expect(wrapper.vm.isReasonModalOpen).toBe(false);
        const resetSelect = getStatusSelect();
        expect(resetSelect.find('select').element.value).toBe('1');

        await resetSelect.find('select').setValue('6');
        expect(wrapper.vm.isReasonModalOpen).toBe(true);
        expect(wrapper.emitted('updateRequest')).toBeFalsy();
    });

    describe('archive status handling', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date(2024, 2, 5, 12));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('opens the reason popup without changing status or emitting an update', async () => {
            const row = { ID: 11, Status: 2, Comments: '' };

            await wrapper.vm.onStatusUpdate(row, 6);

            expect(wrapper.vm.isReasonModalOpen).toBe(true);
            expect(wrapper.vm.selectedReasonRow).toMatchObject(row);
            expect(row.Status).toBe(2);
            expect(wrapper.emitted('updateRequest')).toBeFalsy();
        });

        it('renders the named archive modal and fills the reason from checkboxes', async () => {
            const row = { ID: 16, Name: 'Ravi', Status: 1, Comments: '' };
            await wrapper.vm.onStatusUpdate(row, 'Archive');

            const checkboxes = wrapper.findAll(
                '.reason-option input[type="checkbox"]',
            );
            expect(wrapper.find('.modal-card-head').exists()).toBe(true);
            expect(wrapper.find('.modal-card-body').exists()).toBe(true);
            expect(wrapper.find('.modal-card-foot').exists()).toBe(true);
            expect(wrapper.find('.modal-card-head .delete').exists()).toBe(
                false,
            );
            expect(wrapper.find('.modal-card-title').text()).toBe(
                'Archive request: Ravi',
            );
            expect(wrapper.find('.reason-modal-body > p').text()).toBe(
                'Reason:',
            );
            expect(checkboxes).toHaveLength(3);
            expect(wrapper.text()).toContain('User is not responding');
            expect(wrapper.text()).toContain('User has found a parking spot');
            expect(wrapper.text()).toContain('Request is a duplicate');
            expect(
                wrapper
                    .find('textarea[placeholder="Enter archive reason..."]')
                    .attributes('rows'),
            ).toBe('4');

            await checkboxes[0].setValue(true);
            await checkboxes[1].setValue(true);
            expect(wrapper.vm.requestReason).toBe(
                'User is not responding\nUser has found a parking spot',
            );
            expect(
                wrapper.find('textarea[placeholder="Enter archive reason..."]')
                    .element.value,
            ).toBe('User is not responding\nUser has found a parking spot');

            await checkboxes[0].setValue(false);
            expect(wrapper.vm.requestReason).toBe(
                'User has found a parking spot',
            );
        });

        it('renders only the Spot Denied reasons in the Spot Denied modal', async () => {
            const row = { ID: 17, Name: 'Ravi', Status: 1, Comments: '' };
            await wrapper.vm.onStatusUpdate(row, 'SpotDenied');

            const reasonOptions = wrapper
                .findAll('.reason-option')
                .map((option) => option.text().trim());

            expect(wrapper.find('.modal-card-title').text()).toBe(
                'Spot Denied request: Ravi',
            );
            expect(reasonOptions).toEqual(['Rate issue', 'Distance issue']);
            expect(wrapper.text()).not.toContain('User is not responding');
            expect(wrapper.text()).not.toContain(
                'User has found a parking spot',
            );
            expect(wrapper.text()).not.toContain('Request is a duplicate');
            expect(
                wrapper
                    .find('textarea[placeholder="Enter spot denied reason..."]')
                    .exists(),
            ).toBe(true);
        });

        it('submits the archive status and a dated archive reason comment', async () => {
            const row = { ID: 13, Status: 2, Comments: 'Previous note' };
            await wrapper.vm.onStatusUpdate(row, 6);
            const reasonInput = wrapper.find(
                'textarea[placeholder="Enter archive reason..."]',
            );
            await reasonInput.setValue('  User is not responding  ');
            const selectedRow = wrapper.vm.selectedReasonRow;

            const submitButton = wrapper
                .findAll('.reason-modal-foot button')
                .find((button) => button.text() === 'Submit');
            await submitButton.trigger('click');

            expect(selectedRow.Status).toBe(6);
            expect(selectedRow.Comments).toBe(
                'Previous note\narchive reason : User is not responding [5/03]',
            );
            expect(wrapper.emitted('updateRequest').at(-1)[0]).toBe(
                selectedRow,
            );
            expect(wrapper.vm.isReasonModalOpen).toBe(false);
            expect(wrapper.vm.requestReason).toBe('');
        });

        it('submits Spot Denied status and a dated Spot Denied reason comment', async () => {
            const row = { ID: 18, Status: 2, Comments: 'Previous note' };
            await wrapper.vm.onStatusUpdate(row, 'SpotDenied');

            const rateIssue = wrapper
                .findAll('.reason-option input[type="checkbox"]')[0];
            await rateIssue.setValue(true);

            const submitButton = wrapper
                .findAll('.reason-modal-foot button')
                .find((button) => button.text() === 'Submit');
            await submitButton.trigger('click');

            expect(row.Status).toBe(ParkingRequestStatus.RequestSpotDenied);
            expect(row.Comments).toBe(
                'Previous note\nspot denied reason : Rate issue [5/03]',
            );
            expect(wrapper.emitted('updateRequest').at(-1)[0]).toEqual(row);
            expect(wrapper.vm.isReasonModalOpen).toBe(false);
        });

        it('does not submit an empty reason', async () => {
            const row = { ID: 14, Status: 2, Comments: 'Previous note' };
            await wrapper.vm.onStatusUpdate(row, 6);
            const submitButton = wrapper
                .findAll('.reason-modal-foot button')
                .find((button) => button.text() === 'Submit');

            expect(row).toEqual({
                ID: 14,
                Status: 2,
                Comments: 'Previous note',
            });
            expect(submitButton.attributes('disabled')).toBeDefined();
            expect(wrapper.emitted('updateRequest')).toBeFalsy();
            expect(wrapper.vm.isReasonModalOpen).toBe(true);
        });

        it('cancel closes the archive popup without updating the request', async () => {
            const row = { ID: 15, Status: 2, Comments: '' };
            await wrapper.vm.onStatusUpdate(row, 6);
            wrapper.vm.toggleReason('User is not responding', true);

            const cancelButton = wrapper
                .findAll('.reason-modal-foot button')
                .find((button) => button.text() === 'Cancel');
            await cancelButton.trigger('click');

            expect(row.Status).toBe(2);
            expect(row.Comments).toBe('');
            expect(wrapper.emitted('updateRequest')).toBeFalsy();
            expect(wrapper.vm.isReasonModalOpen).toBe(false);
            expect(wrapper.vm.selectedReasonRow).toBeNull();
            expect(wrapper.vm.selectedReasons).toEqual([]);
        });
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
        expect(wrapper.vm.formatDate(new Date(2024, 0, 5, 12), 'D/MM')).toBe(
            '5/01',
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
            updatedAtStart: '2024-01-01',
            updatedAtEnd: '2024-01-05',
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
        expect(wrapper.vm.filters.UpdatedAt).toEqual([
            '2024-01-01',
            '2024-01-05',
        ]);
        expect(wrapper.vm.updatedDateRange).toHaveLength(2);
    });

    it('restores date range filter from route query on mount', () => {
        const testRequests = [
            { ID: 1, UpdatedAt: '2024-01-01T12:00:00Z' },
            { ID: 2, UpdatedAt: '2024-01-05T12:00:00Z' },
            { ID: 3, UpdatedAt: '2024-01-06T12:00:00Z' },
        ];
        store.state.searchPortal.filteredParkingRequests = testRequests;

        wrapper.unmount();
        wrapper = mountTemplate(
            {
                tab: 'parking-request',
                updatedAtStart: '2024-01-01',
                updatedAtEnd: '2024-01-05',
            },
            { parkingRequests: testRequests },
        );

        expect(wrapper.vm.filters.UpdatedAt).toEqual([
            '2024-01-01',
            '2024-01-05',
        ]);
        expect(wrapper.vm.updatedDateRange).toEqual([
            new Date(2024, 0, 1),
            new Date(2024, 0, 5),
        ]);
        expect(
            wrapper.vm.filteredParkingRequestsByDate.map((request) => request.ID),
        ).toEqual([1, 2]);
    });

    it('ignores invalid or inverted date range params and unknown status safely', async () => {
        wrapper.vm.$route.query = {
            updatedAtStart: '2024-01-10',
            updatedAtEnd: '2024-01-05',
            status: '999',
        };

        await wrapper.setProps({ parkingRequests: [...parkingRequests] });
        await flushPromises();

        expect(wrapper.vm.filters.UpdatedAt).toBeNull();
        expect(wrapper.vm.updatedDateRange).toBeNull();
        expect(wrapper.vm.filters.Status).toBe('');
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
