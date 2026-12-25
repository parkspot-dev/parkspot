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
                    AtomInput: {
                        name: 'AtomInput',
                        template: '<input class="apartment-input" />',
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

    it('renders No apartment name when ApartmentName is empty', () => {
        store = createStoreInstance({
            state: {
                spotDetails: {
                    Name: 'Test Spot',
                    ApartmentName: '',
                },
            },
        });
        wrapper = mountComponent();
        expect(wrapper.text()).toContain('No apartment name');
    });

    it('renders ApartmentName when present', () => {
        store = createStoreInstance({
            state: {
                spotDetails: {
                    Name: 'Test Spot',
                    ApartmentName: 'Skyline Towers',
                },
            },
        });
        wrapper = mountComponent();
        expect(wrapper.text()).toContain('Skyline Towers');
    });

    it('shows edit pencil icon for apartment', () => {
        wrapper = mountComponent();
        const apartmentRow = wrapper
            .findAll('.spot-detail-owner table tr')
            .find((row) => row.text().includes('Apartment'));
        expect(apartmentRow.find('.edit-icon').exists()).toBe(true);
    });

    it('enters apartment edit mode and renders input when pencil icon is clicked', async () => {
        wrapper = mountComponent();
        const apartmentRow = wrapper
            .findAll('.spot-detail-owner table tr')
            .find((row) => row.text().includes('Apartment'));
        await apartmentRow.find('.edit-icon').trigger('click');
        await wrapper.vm.$nextTick();
        expect(wrapper.vm.isEditingApartment).toBe(true);
        expect(wrapper.findComponent({ name: 'AtomInput' }).exists()).toBe(
            true,
        );
    });

    it('calls updateApartmentName on saveApartment and exits edit mode', async () => {
        const updateApartmentName = vi.fn().mockResolvedValue();
        store = createStoreInstance({
            actions: { updateApartmentName },
        });
        wrapper = mountComponent();
        wrapper.vm.enableEdit('Apartment');
        wrapper.vm.editableApartment = '  Palm Residency  ';
        wrapper.vm.saveApartment();
        await flushPromises();
        expect(updateApartmentName).toHaveBeenCalledWith(
            expect.anything(),
            'Palm Residency',
        );
        expect(wrapper.vm.isEditingApartment).toBe(false);
        expect(wrapper.vm.editField).toBe(null);
    });
});
