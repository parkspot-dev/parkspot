import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import TemplateSpotDetail from '@/components/templates/TemplateSpotDetail.vue';

describe('TemplateSpotDetail.vue', () => {
    let store;
    let actions;
    let wrapper;

    const mountComponent = () =>
        mount(TemplateSpotDetail, {
            global: {
                plugins: [store],
                stubs: {
                    BodyWrapper: { template: '<div><slot /></div>' },
                    ImageGallery: {
                        template: '<div />',
                        props: ['images', 'locationName', 'removable'],
                    },
                    SpotRateCard: true,
                    MapContainer: {
                        template: '<div />',
                        props: ['center', 'spotDetails', 'zoom'],
                    },
                    InfographicSteps: true,
                    AtomDatePicker: {
                        name: 'AtomDatePicker',
                        template: '<div class="date-picker"></div>',
                    },
                    AtomTextarea: {
                        name: 'AtomTextarea',
                        template: '<div class="remark-textarea"></div>',
                    },
                    AtomButton: {
                        template:
                            '<button @click="$emit(\'click\')"><slot /></button>',
                    },
                },
            },
        });

    const createStoreInstance = (overrides = {}) => {
        actions = {
            getSpotDetails: vi.fn().mockResolvedValue(),
            ...overrides.actions,
        };

        return createStore({
            modules: {
                sdp: {
                    namespaced: true,
                    actions,
                    state: {
                        images: ['img1.jpg'],
                        thumbnail: ['thumb1.jpg'],
                        center: [12.97, 77.59],
                        isAvailable: true,
                        ownerInfoDetails: {
                            UserName: 'dev_shrivastav',
                            FullName: 'Dev Shrivastav',
                            Mobile: '9876543210',
                            KYCStatus: 1,
                        },
                        paymentDetails: 'UPI: dev@okaxis',
                        selectedSpot: [
                            { Name: 'Test Spot', Lat: 11.11, Long: 22.22 },
                        ],
                        spotDetails: {
                            Name: 'Test Spot',
                            Address: 'C-51 Shyam Park Extension',
                            Area: 'Ghaziabad',
                            City: 'Uttar Pradesh',
                            Facilities: [
                                {
                                    FacilityID: 1,
                                    Name: 'CCTV',
                                    IconURL: 'cctv_icon',
                                },
                            ],
                            Remark: 'Good',
                            UpdatedAt: '2025-12-01',
                            LastCallDate: '2025-12-10',
                            Lat: 11.11,
                            Long: 22.22,
                        },
                        spotInProgressBookings: [
                            {
                                ID: 'B1',
                                Status: 1,
                                AgentFullName: 'Preety Sharma',
                            },
                        ],
                        ...overrides.state,
                    },
                },
                user: {
                    namespaced: true,
                    state: {
                        isAdmin: false,
                        ...overrides.userState,
                    },
                },
            },
        });
    };

    const createAdminStore = (isAdmin, actionsOverride = {}) =>
        createStore({
            modules: {
                sdp: {
                    namespaced: true,
                    actions: {
                        getSpotDetails: vi.fn().mockResolvedValue(),
                        deleteSpot: vi.fn().mockResolvedValue(),
                        ...actionsOverride,
                    },
                    state: () => ({
                        images: ['img1.jpg'],
                        thumbnail: ['thumb1.jpg'],
                        center: [12.97, 77.59],
                        isAvailable: true,
                        ownerInfoDetails: {
                            UserName: 'dev_shrivastav',
                        },
                        paymentDetails: 'UPI',
                        selectedSpot: [
                            { Name: 'Test Spot', Lat: 11.11, Long: 22.22 },
                        ],
                        spotDetails: {
                            Name: 'Test Spot',
                            Address: 'C-51 Shyam Park Extension',
                            Area: 'Ghaziabad',
                            City: 'Uttar Pradesh',
                            UpdatedAt: '2025-12-01',
                            LastCallDate: '2025-12-10',
                            Lat: 11.11,
                            Long: 22.22,
                        },
                        spotInProgressBookings: [],
                    }),
                },
                user: {
                    namespaced: true,
                    state: () => ({
                        isAdmin,
                    }),
                },
            },
        });

    beforeEach(() => {
        store = createStoreInstance();
    });

    afterEach(() => {
        wrapper?.unmount();
        vi.restoreAllMocks();
    });

    it('renders spot title and address', () => {
        wrapper = mountComponent();
        expect(wrapper.find('h1').text()).toBe('Test Spot');
        expect(wrapper.text()).toContain('C-51 Shyam Park Extension');
        expect(wrapper.text()).toContain('Ghaziabad');
        expect(wrapper.text()).toContain('Uttar Pradesh');
    });

    it('returns images when available', () => {
        wrapper = mountComponent();
        expect(wrapper.vm.displayImages).toEqual(['img1.jpg']);
    });

    it('falls back to thumbnail when images is empty', () => {
        store = createStoreInstance({
            state: { images: [] },
        });
        wrapper = mountComponent();
        expect(wrapper.vm.displayImages).toEqual(['thumb1.jpg']);
    });

    it('hides facilities section when no facilities', () => {
        store = createStoreInstance({
            state: {
                spotDetails: { Facilities: [] },
            },
        });

        wrapper = mountComponent();
        expect(wrapper.find('.facility-card').exists()).toBe(false);
    });

    it('emits goToSearchPortal with correct lat long', async () => {
        wrapper = mountComponent();
        const buttons = wrapper.findAll('button');
        await buttons[0].trigger('click');
        expect(wrapper.emitted().goToSearchPortal[0]).toEqual([[11.11, 22.22]]);
    });

    it('emits changeAvailability -1 on Mark Rented', async () => {
        wrapper = mountComponent();
        const buttons = wrapper.findAll('button');
        await buttons[1].trigger('click');
        expect(wrapper.emitted().changeAvailability[0]).toEqual([-1]);
    });

    it('emits changeAvailability 1 on Mark Available', async () => {
        store = createStoreInstance({
            state: { isAvailable: false },
        });

        wrapper = mountComponent();
        const buttons = wrapper.findAll('button');
        await buttons[1].trigger('click');
        expect(wrapper.emitted().changeAvailability[0]).toEqual([1]);
    });

    it('emits changeLastCallDate from AtomDatePicker', async () => {
        wrapper = mountComponent();
        const picker = wrapper.findComponent({ name: 'AtomDatePicker' });
        picker.vm.$emit('changed', '2025-12-20');
        await wrapper.vm.$nextTick();
        expect(wrapper.emitted().changeLastCallDate[0]).toEqual(['2025-12-20']);
    });

    it('emits changeRemark from AtomTextarea', async () => {
        wrapper = mountComponent();
        const textarea = wrapper.findComponent({ name: 'AtomTextarea' });
        textarea.vm.$emit('changed', 'Updated Remark');
        await wrapper.vm.$nextTick();
        expect(wrapper.emitted().changeRemark[0]).toEqual(['Updated Remark']);
    });

    it('handles getSpotDetails failure gracefully', async () => {
        store = createStoreInstance({
            actions: {
                getSpotDetails: vi
                    .fn()
                    .mockRejectedValue(new Error('API Error')),
            },
        });

        wrapper = mountComponent();
        await flushPromises();
        expect(wrapper.exists()).toBe(true);
    });

    it('matches snapshot for title section', () => {
        wrapper = mountComponent();
        expect(wrapper.find('h1').html()).toMatchSnapshot();
    });

    it('matches snapshot for first facility item', () => {
        wrapper = mountComponent();
        const facility = wrapper.find('.facility-card');
        expect(facility.exists()).toBe(true);
        expect(facility.html()).toMatchSnapshot();
    });
    it('shows edit pencil icon for admin when not editing address', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        const addressEditIcon = wrapper.find('.editable-label .edit-icon');
        expect(addressEditIcon.exists()).toBe(true);
    });

    it('hides edit pencil icon for non-admin user', async () => {
        store = createAdminStore(false);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        const addressEditIcon = wrapper.find('.editable-label .edit-icon');
        expect(addressEditIcon.exists()).toBe(false);
    });

    it('enters address edit mode when pencil icon is clicked', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        const addressEditIcon = wrapper.find('.editable-label .edit-icon');
        await addressEditIcon.trigger('click');
        expect(wrapper.vm.isEditingAddress).toBe(true);
    });

    it('renders address textarea when in edit mode', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        const addressEditIcon = wrapper.find('.editable-label .edit-icon');
        await addressEditIcon.trigger('click');
        await wrapper.vm.$nextTick();
        expect(wrapper.findComponent({ name: 'AtomTextarea' }).exists()).toBe(
            true,
        );
    });

    it('renders Address, Area, and City radio buttons when editing address', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        await wrapper.find('.editable-label .edit-icon').trigger('click');
        await wrapper.vm.$nextTick();

        const radios = wrapper.findAll(
            '.address-radio-group input[type="radio"]',
        );
        expect(radios).toHaveLength(3);
        expect(radios.map((r) => r.attributes('value'))).toEqual([
            'Address',
            'Area',
            'City',
        ]);
        expect(wrapper.vm.selectedAddressField).toBe('Address');
        expect(wrapper.vm.editableAddress).toBe('C-51 Shyam Park Extension');
    });

    it('updates editableAddress when switching radio buttons and saves selected field', async () => {
        const updateAddressMock = vi.fn().mockResolvedValue();
        store = createAdminStore(true, { updateAddress: updateAddressMock });
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();

        await wrapper.find('.editable-label .edit-icon').trigger('click');
        await wrapper.vm.$nextTick();

        const areaRadio = wrapper.find(
            '.address-radio-group input[value="Area"]',
        );
        await areaRadio.setValue(true);
        expect(wrapper.vm.selectedAddressField).toBe('Area');
        expect(wrapper.vm.editableAddress).toBe('Ghaziabad');

        wrapper.vm.editableAddress = 'Indirapuram';
        await wrapper.find('.edit-actions button').trigger('click');

        expect(updateAddressMock).toHaveBeenCalledWith(expect.anything(), {
            field: 'Area',
            value: 'Indirapuram',
        });
        expect(wrapper.vm.isEditingAddress).toBe(false);
    });

    it('resets selected field and editableAddress on cancel', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();

        await wrapper.find('.editable-label .edit-icon').trigger('click');
        await wrapper.vm.$nextTick();

        const cityRadio = wrapper.find(
            '.address-radio-group input[value="City"]',
        );
        await cityRadio.setValue(true);
        expect(wrapper.vm.editableAddress).toBe('Uttar Pradesh');

        const buttons = wrapper.findAll('.edit-actions button');
        await buttons[1].trigger('click');

        expect(wrapper.vm.isEditingAddress).toBe(false);
        expect(wrapper.vm.selectedAddressField).toBe('Address');
        expect(wrapper.vm.editableAddress).toBe('C-51 Shyam Park Extension');
    });

    it('does not render Delete button when user is not an admin', async () => {
        store = createAdminStore(false);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.delete-btn').exists()).toBe(false);
    });

    it('renders Delete button when user is an admin', async () => {
        store = createAdminStore(true);
        wrapper = mountComponent();
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.delete-btn').exists()).toBe(true);
    });

    it('confirmDeleteSpot opens $buefy.dialog.prompt asking for deletion reason with required input', async () => {
        const deleteSpotMock = vi.fn().mockResolvedValue({});
        store = createAdminStore(true, { deleteSpot: deleteSpotMock });
        wrapper = mountComponent();
        wrapper.vm.$router = { push: vi.fn() };
        let promptOptions;
        wrapper.vm.$buefy = {
            dialog: {
                prompt: vi.fn((opts) => {
                    promptOptions = opts;
                }),
            },
            toast: { open: vi.fn() },
        };

        await wrapper.vm.confirmDeleteSpot();

        expect(wrapper.vm.$buefy.dialog.prompt).toHaveBeenCalled();
        expect(promptOptions).toMatchObject({
            title: 'Delete Spot',
            message: 'Please specify the reason for deleting this site',
            size: 'is-medium',
            inputAttrs: {
                type: 'textarea',
                required: true,
                placeholder: 'Enter reason for deleting this site',
            },
            type: 'is-danger',
            cancelType: 'is-primary',
        });

        await promptOptions.onConfirm('Duplicate spot listing');
        expect(deleteSpotMock).toHaveBeenCalledWith(
            expect.anything(),
            'Duplicate spot listing',
        );
        expect(wrapper.vm.$router.push).toHaveBeenCalledWith('/');
    });
});
