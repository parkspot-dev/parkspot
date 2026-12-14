import { mount } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createStore } from 'vuex';
import TemplateBookingPortal from '@/components/templates/TemplateBookingPortal.vue';
import { PaymentStatus, KYCStatus, BookingStatus } from '@/constant/enums';

const routerMock = {
    resolve: vi.fn(({ name }) => ({ href: `/mocked/${name}` })),
};

const bookingDetailsMock = {
    Booking: {
        ID: 101,
        SiteID: 'SITE123',
        Status: 1,
        Remark: 'Test remark',
        CreatedAt: '2024-01-01T00:00:00Z',
        StartTime: '2024-01-02T00:00:00Z',
        EndTime: '2024-01-03T00:00:00Z',
        Rent: 1000,
        BaseAmount: 500,
        PaymentPeriod: 0,
        ConvenienceFee: 50,
        SecurityDeposit: 1000,
        RentCycle: 30,
        AgentUserName: 'agent1',
        UserName: 'user1',
        VOUserName: 'vo_user1',
        Name: 'Test User',
        Mobile: '1234567890',
        EmailID: 'test@example.com',
        VehicleNumber: 'OB123CD',
        VOKYCStatus: 1,
    },
    Payments: [],
};

const paymentsMock = [
    {
        PaymentID: 1,
        Type: 0,
        Status: PaymentStatus.PaymentSuccess,
        Amount: 500,
        AmountToSo: 400,
        CreatedAt: '2024-01-01T00:00:00Z',
        SucceededAt: '2024-01-01T00:00:00Z',
        TransferredAt: '2024-01-01T00:00:00Z',
    },
];

const createVuexStore = (isAdmin = true, isAgent = false) =>
    createStore({
        modules: {
            app: {
                namespaced: true,
                state: () => ({
                    agents: [
                        { UserName: 'agent1', FullName: 'Agent One' },
                        { UserName: 'agent2', FullName: 'Agent Two' },
                    ],
                }),
            },
            bookingPortal: {
                namespaced: true,
                state: () => ({
                    bookingDetails: bookingDetailsMock,
                    initialActiveBookingDetails: bookingDetailsMock.Booking,
                    agents: [
                        { UserName: 'agent1', FullName: 'Agent One' },
                        { UserName: 'agent2', FullName: 'Agent Two' },
                    ],
                    paymentDetails: null,
                    status: '',
                    statusMessage: '',
                    successMessage: '',
                }),
                actions: {
                    setUpdatedFields: vi.fn(),
                    createRefund: vi.fn(),
                    changePaymentType: vi.fn(),
                },
                mutations: {
                    'set-isField-updated': vi.fn(),
                },
            },
            user: {
                namespaced: true,
                state: () => ({
                    isAdmin,
                    isAgent,
                }),
                actions: {
                    getUserProfile: vi.fn(),
                },
            },
        },
    });

const factory = (isAdmin = true, isAgent = false) => {
    const store = createVuexStore(isAdmin, isAgent);
    const wrapper = mount(TemplateBookingPortal, {
        global: {
            plugins: [store],
            stubs: {
                AtomButton: {
                    template: `<button @click="$emit('click')"><slot /></button>`,
                },
                AtomIcon: {
                    template: `<span @click="$emit('click')"></span>`,
                },
                AtomTooltip: true,
                AtomDatePicker: true,
                AtomInput: { template: `<input />` },
                AtomTextarea: {
                    props: ['modelValue', 'rowNo', 'size', 'placeholder'],
                    template: `<textarea :value="modelValue" @input="$emit('update:modelValue', $event.target.value)"></textarea>`,
                },
                RefundDialog: true,
                SelectInput: {
                    name: 'SelectInput',
                    template: `<select></select>`,
                },
                RouterLink: true,
            },
            mocks: {
                $router: routerMock,
                $buefy: {
                    toast: { open: vi.fn() },
                    dialog: { alert: vi.fn() },
                },
            },
        },
    });

    return { wrapper, store };
};

describe('TemplateBookingPortal.vue', () => {
    let wrapper;
    let store;

    beforeEach(() => {
        vi.clearAllMocks();
        global.navigator.clipboard = {
            writeText: vi.fn().mockResolvedValue(),
        };
        ({ wrapper, store } = factory(true));
    });

    afterEach(() => {
        delete global.navigator.clipboard;
        wrapper?.unmount();
    });

    it('renders component properly', () => {
        expect(wrapper.exists()).toBe(true);
    });

    it('renders booking ID and site ID', () => {
        expect(wrapper.text()).toContain('101');
        expect(wrapper.text()).toContain('SITE123');
    });

    it('allows admins to open the Site ID edit modal', async () => {
        wrapper.vm.newSiteId = 'OLD_SITE';

        await wrapper.find('button[aria-label="Edit Site ID"]').trigger('click');

        expect(wrapper.vm.showSiteIdModal).toBe(true);
        expect(wrapper.vm.newSiteId).toBe('');
    });

    it('does not show the Site ID edit button to non-admin users', () => {
        const { wrapper: nonAdminWrapper } = factory(false);

        expect(
            nonAdminWrapper.find('button[aria-label="Edit Site ID"]').exists(),
        ).toBe(false);

        nonAdminWrapper.unmount();
    });

    it('requires a new Site ID before submitting', () => {
        wrapper.vm.showSiteIdModal = true;
        wrapper.vm.newSiteId = '   ';

        wrapper.vm.submitSiteIdChange();

        expect(wrapper.vm.$buefy.dialog.alert).toHaveBeenCalledWith(
            expect.objectContaining({
                message: 'Please enter a new Site ID.',
            }),
        );
        expect(wrapper.emitted('update-booking-details')).toBeFalsy();
        expect(wrapper.vm.showSiteIdModal).toBe(true);
    });

    it('trims and submits a changed Site ID through the booking update flow', () => {
        const setUpdatedFields = vi.spyOn(wrapper.vm, 'setUpdatedFields');
        wrapper.vm.showSiteIdModal = true;
        wrapper.vm.newSiteId = ' SITE456 ';

        wrapper.vm.submitSiteIdChange();

        expect(wrapper.vm.currBookingDetails.Booking.SiteID).toBe('SITE456');
        expect(setUpdatedFields).toHaveBeenCalledWith(['SiteID']);
        expect(wrapper.emitted('update-booking-details')[0][0]).toMatchObject({
            SiteID: 'SITE456',
        });
        expect(wrapper.vm.showSiteIdModal).toBe(false);
        expect(wrapper.vm.newSiteId).toBe('');
    });

    it('does not submit when the Site ID is unchanged', () => {
        wrapper.vm.showSiteIdModal = true;
        wrapper.vm.newSiteId = ' SITE123 ';

        wrapper.vm.submitSiteIdChange();

        expect(wrapper.emitted('update-booking-details')).toBeFalsy();
        expect(wrapper.vm.showSiteIdModal).toBe(false);
    });

    it('renders vehicle owner user name (VOUserName)', async () => {
        expect(wrapper.text()).toContain('vo_user1');

        await wrapper.setData({
            currBookingDetails: {
                ...wrapper.vm.currBookingDetails,
                Booking: {
                    ...wrapper.vm.currBookingDetails.Booking,
                    VOUserName: 'updated_vo_username',
                },
            },
        });

        expect(wrapper.text()).toContain('updated_vo_username');
        expect(wrapper.text()).not.toContain('vo_user1');
    });

    it('emits payment-link event when getPaymentLink is called', () => {
        wrapper.vm.getPaymentLink();

        const emitted = wrapper.emitted('payment-link');

        expect(emitted).toHaveLength(1);
        expect(emitted[0][0]).toEqual({
            BookingID: '101',
            Discount: 0.0,
            Promocode: '',
        });
    });

    it('enters edit mode for Booking Details', async () => {
        await wrapper.vm.enableEdit('Booking Details');
        expect(wrapper.vm.editField).toBe('Booking Details');
    });

    it('emits update-booking-details on save when data is changed', async () => {
        await wrapper.vm.enableEdit('Booking Details');
        wrapper.vm.currBookingDetails.Booking.Remark = 'Updated remark';
        await wrapper.vm.saveField();

        const emitted = wrapper.emitted('update-booking-details');

        expect(emitted).toHaveLength(1);
        expect(emitted[0][0]).toMatchObject({
            Remark: 'Updated remark',
        });
    });

    it('shows validation error when rent is invalid', async () => {
        wrapper.vm.currBookingDetails.Booking.Rent = 0;

        await wrapper.vm.enableEdit('Rent Details');
        await wrapper.vm.saveField();

        expect(wrapper.vm.rentValidationError).toBe(
            'Rent must be greater than zero',
        );
    });

    it('does not emit update-booking-details if rent validation fails', async () => {
        wrapper.vm.currBookingDetails.Booking.Rent = 0;

        await wrapper.vm.enableEdit('Rent Details');
        await wrapper.vm.saveField();

        expect(wrapper.emitted('update-booking-details')).toBeFalsy();
    });

    it('updates currBookingDetails when store bookingDetails changes', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                Remark: 'Updated',
            },
        };
        await wrapper.vm.$nextTick();

        expect(wrapper.vm.currBookingDetails.Booking.Remark).toBe('Updated');
    });

    it('shows error dialog when status is error', async () => {
        store.state.bookingPortal.status = 'error';
        store.state.bookingPortal.statusMessage = 'Something went wrong';

        await wrapper.vm.$nextTick();

        expect(wrapper.vm.$buefy.dialog.alert).toHaveBeenCalled();
    });

    it('shows success dialog when status is success', async () => {
        store.state.bookingPortal.status = 'success';
        store.state.bookingPortal.statusMessage = 'Success';

        await wrapper.vm.$nextTick();

        expect(wrapper.vm.$buefy.dialog.alert).toHaveBeenCalled();
    });

    it('formats date correctly', () => {
        expect(wrapper.vm.getFormattedDate('2025-01-01T00:00:00Z')).toContain(
            '2025',
        );
    });

    it('returns -- for default invalid date', () => {
        expect(wrapper.vm.getFormattedDate('0001-01-01T00:00:00Z')).toBe('--');
    });

    it('returns correct payment class', () => {
        expect(wrapper.vm.getPaymentClass(PaymentStatus.PaymentPending)).toBe(
            'payment-pending',
        );
        expect(
            wrapper.vm.getPaymentClass(PaymentStatus.PaymentIncomplete),
        ).toBe('payment-pending');
        expect(wrapper.vm.getPaymentClass(PaymentStatus.PaymentSuccess)).toBe(
            'payment-success',
        );
        expect(wrapper.vm.getPaymentClass(999)).toBe('payment-failed');
    });

    it('resets data on cancelField', async () => {
        await wrapper.vm.enableEdit('Booking Details');
        wrapper.vm.currBookingDetails.Booking.Remark = 'Changed';

        wrapper.vm.cancelField();

        expect(wrapper.vm.editField).toBe(null);
        expect(wrapper.vm.currBookingDetails.Booking.Remark).toBe(
            bookingDetailsMock.Booking.Remark,
        );
    });

    it('dispatches changePaymentType with correct mapped payment type', () => {
        const spy = vi.spyOn(store, 'dispatch');

        const paymentTypeValue = 'UPI';
        const expectedIndex =
            wrapper.vm.paymentTypeLabels.indexOf(paymentTypeValue);

        wrapper.vm.updatePaymentType(paymentTypeValue, 55);

        expect(spy).toHaveBeenCalledWith('bookingPortal/changePaymentType', {
            paymentID: 55,
            paymentType: expectedIndex,
        });
    });

    it('does not show payment type SelectInput for non-admin user', async () => {
        ({ wrapper, store } = factory(false));

        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                Payments: paymentsMock,
            },
        };

        await wrapper.vm.$nextTick();
        expect(wrapper.findComponent({ name: 'SelectInput' }).exists()).toBe(
            false,
        );
        expect(wrapper.text()).toContain(
            wrapper.vm.getPaymentTypeLabel(paymentsMock[0].Type),
        );
    });

    it('copies payment url and updates tooltip label', async () => {
        store.state.bookingPortal.paymentDetails = {
            PayUrl: 'https://pay.test',
        };

        await wrapper.vm.copyUrl();

        expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(
            'https://pay.test',
        );
        expect(wrapper.vm.toolTipLabel).toBe('Copied!!');
    });

    it('emits refresh-payment-status event with correct payment id', () => {
        wrapper.vm.refreshPaymentStatus(123);

        expect(wrapper.emitted('refresh-payment-status')).toHaveLength(1);
        expect(wrapper.emitted('refresh-payment-status')[0]).toEqual([123]);
    });

    it('clears validation errors when valid input is provided', () => {
        wrapper.vm.currBookingDetails.Booking.Rent = 0;
        wrapper.vm.validateRentInput();

        expect(wrapper.vm.rentValidationError).toBe(
            'Rent must be greater than zero',
        );

        wrapper.vm.currBookingDetails.Booking.Rent = 100;
        wrapper.vm.validateRentInput();

        expect(wrapper.vm.rentValidationError).toBe('');
    });

    it('validates SO charges input correctly', () => {
        wrapper.vm.currBookingDetails.Booking.Rent = 100;
        wrapper.vm.currBookingDetails.Booking.BaseAmount = 200;

        wrapper.vm.validateSOChargesInput();
        expect(wrapper.vm.soChargesValidationError).toBe(
            'SO Charges cannot be greater than Rent amount',
        );

        wrapper.vm.currBookingDetails.Booking.BaseAmount = 50;
        wrapper.vm.validateSOChargesInput();

        expect(wrapper.vm.soChargesValidationError).toBe('');
    });

    it('opens and closes refund dialog', () => {
        wrapper.vm.openRefundDialog(10, 500);

        expect(wrapper.vm.refundDialogVisible).toBe(true);
        expect(wrapper.vm.paymentID).toBe(10);
        expect(wrapper.vm.selectedPaymentAmount).toBe(500);

        wrapper.vm.closeRefundDialog();
        expect(wrapper.vm.refundDialogVisible).toBe(false);
    });

    it('dispatches createRefund on refund confirmation', () => {
        const spy = vi.spyOn(store, 'dispatch');

        wrapper.vm.paymentID = 99;
        wrapper.vm.handleRefundConfirm({
            refundAmount: '100.50',
            isSecurityDeposit: true,
        });

        expect(spy).toHaveBeenCalledWith('bookingPortal/createRefund', {
            PaymentID: 99,
            Amount: 100.5,
            IsRefundingSecurity: true,
        });
    });

    it('computed selectedAgent getter and setter work correctly', async () => {
        expect(wrapper.vm.selectedAgent).toBe(0);

        wrapper.vm.selectedAgent = 1;
        await wrapper.vm.$nextTick();

        expect(wrapper.vm.currBookingDetails.Booking.AgentUserName).toBe(
            'agent2',
        );
        expect(wrapper.vm.selectedAgent).toBe(1);
    });

    it('renders KYC status as anchor link with the username query and opens in new tab', async () => {
        await wrapper.vm.$nextTick();

        const kycLink = wrapper.find('a.kyc-link');

        expect(kycLink.exists()).toBe(true);
        expect(kycLink.attributes('href')).toBe('/mocked/kyc-status');
        expect(kycLink.attributes('target')).toBe('_blank');
        expect(routerMock.resolve).toHaveBeenCalledWith({
            name: 'kyc-status',
            query: { user_name: bookingDetailsMock.Booking.VOUserName },
        });
    });

    it('passes special characters in the username to the KYC route query', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                VOUserName: 'vo user+1',
            },
        };
        await wrapper.vm.$nextTick();

        expect(routerMock.resolve).toHaveBeenCalledWith({
            name: 'kyc-status',
            query: { user_name: 'vo user+1' },
        });
    });

    it('renders mobile number as anchor link to parking request search portal', async () => {
        await wrapper.vm.$nextTick();

        const mobileLink = wrapper.find('a.mobile-link');

        expect(mobileLink.exists()).toBe(true);
        expect(mobileLink.attributes('href')).toBe('/mocked/SearchPortal');
        expect(mobileLink.attributes('target')).toBe('_blank');
        expect(routerMock.resolve).toHaveBeenCalledWith({
            name: 'SearchPortal',
            query: {
                tab: 'parking-request',
                mobile: bookingDetailsMock.Booking.Mobile,
            },
        });
    });

    it('hides KYC link when status is NotSet or username is missing', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                VOKYCStatus: KYCStatus.NotSet,
            },
        };
        await wrapper.vm.$nextTick();

        // link hidden
        expect(wrapper.find('a.kyc-link').exists()).toBe(false);

        // span visible
        const statusSpan = wrapper.find('span.kyc-status-text');
        expect(statusSpan.exists()).toBe(true);

        // label present
        expect(statusSpan.text()).toBeTruthy();

        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                VOKYCStatus: KYCStatus.Verified,
                VOUserName: '',
            },
        };
        await wrapper.vm.$nextTick();

        expect(wrapper.find('a.kyc-link').exists()).toBe(false);
    });

    it('uses fallback # URL when mobile number is missing', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                Mobile: '',
            },
        };

        await wrapper.vm.$nextTick();

        const mobileLink = wrapper.find('a.mobile-link');

        expect(mobileLink.exists()).toBe(true);
        expect(mobileLink.attributes('href')).toBe('#');
    });

    it('renders fallback text "View KYC" when KYC label is falsy', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                VOKYCStatus: -1, // invalid enum
            },
        };
        await wrapper.vm.$nextTick();
        const kycLink = wrapper.find('a.kyc-link');

        expect(kycLink.exists()).toBe(true);
        expect(kycLink.text()).toBe('View KYC');
    });

    it('applies is-not-set class when VOKYCStatus is NotSet', async () => {
        store.state.bookingPortal.bookingDetails = {
            ...bookingDetailsMock,
            Booking: {
                ...bookingDetailsMock.Booking,
                VOKYCStatus: KYCStatus.NotSet,
            },
        };
        await wrapper.vm.$nextTick();
        const statusSpan = wrapper.find('span.kyc-status-text');
        expect(statusSpan.classes()).toContain('is-not-set');
    });

    it('shows warning alert and blocks status change when Agent tries to change status to Confirmed, Payment Pending, or Visiting without verified KYC', async () => {
        const { wrapper: agentWrapper } = factory(false, true);
        agentWrapper.vm.editField = 'Booking Details';
        agentWrapper.vm.currBookingDetails.Booking.VOKYCStatus =
            KYCStatus.Pending;
        agentWrapper.vm.currBookingDetails.Booking.Status =
            BookingStatus.BookingPaymentPending;

        await agentWrapper.vm.$nextTick();

        agentWrapper.vm.saveField();

        expect(agentWrapper.vm.$buefy.dialog.alert).toHaveBeenCalledWith(
            expect.objectContaining({
                message: 'First complete the KYC to change the status',
                type: 'is-warning',
            }),
        );
        expect(agentWrapper.vm.currBookingDetails.Booking.Status).toBe(1);
    });

    it('allows status change when Agent has verified KYC', async () => {
        const { wrapper: agentWrapper } = factory(false, true);
        agentWrapper.vm.editField = 'Booking Details';
        agentWrapper.vm.currBookingDetails.Booking.VOKYCStatus =
            KYCStatus.Verified;
        agentWrapper.vm.currBookingDetails.Booking.Status =
            BookingStatus.BookingConfirmed;

        await agentWrapper.vm.$nextTick();

        agentWrapper.vm.saveField();

        expect(agentWrapper.emitted('update-booking-details')).toBeTruthy();
    });

    it('allows Agent to change status to Cancelled (2) even without verified KYC by opening the cancel reason modal', async () => {
        const { wrapper: agentWrapper } = factory(false, true);
        agentWrapper.vm.editField = 'Booking Details';
        agentWrapper.vm.currBookingDetails.Booking.VOKYCStatus =
            KYCStatus.Pending;
        agentWrapper.vm.currBookingDetails.Booking.Status =
            BookingStatus.BookingCancelled;

        await agentWrapper.vm.$nextTick();

        agentWrapper.vm.saveField();

        expect(agentWrapper.vm.isBookingCancelModalOpen).toBe(true);
        expect(agentWrapper.emitted('update-booking-details')).toBeFalsy();

        agentWrapper.vm.toggleBookingCancelReason(
            'VO moved to different location',
            true,
        );
        agentWrapper.vm.submitBookingCancel();

        expect(agentWrapper.emitted('update-booking-details')).toBeTruthy();
        expect(agentWrapper.vm.isBookingCancelModalOpen).toBe(false);
    });

    it('opens the cancel modal immediately when status select is changed to Cancelled', async () => {
        wrapper.vm.editField = 'Booking Details';
        await wrapper.vm.$nextTick();

        const statusSelect = wrapper.find('select');
        await statusSelect.setValue(String(BookingStatus.BookingCancelled));

        expect(wrapper.vm.isBookingCancelModalOpen).toBe(true);
        expect(wrapper.emitted('update-booking-details')).toBeFalsy();
    });

    it('uses the expected cancellation reason options and toggles them accurately', () => {
        expect(wrapper.vm.bookingCancelReasonOptions).toEqual([
            'VO moved to different location',
            'Expected short term',
            'SO purchased vehicle',
        ]);

        wrapper.vm.toggleBookingCancelReason(
            'VO moved to different location',
            true,
        );
        wrapper.vm.toggleBookingCancelReason('Expected short term', true);
        expect(wrapper.vm.selectedBookingCancelReasons).toEqual([
            'VO moved to different location',
            'Expected short term',
        ]);
        expect(wrapper.vm.bookingCancelReason).toBe(
            'VO moved to different location\nExpected short term',
        );

        wrapper.vm.toggleBookingCancelReason(
            'VO moved to different location',
            false,
        );
        expect(wrapper.vm.selectedBookingCancelReasons).toEqual([
            'Expected short term',
        ]);
        expect(wrapper.vm.bookingCancelReason).toBe('Expected short term');
    });

    it('appends cancellation reason to Remark and emits update on submit', async () => {
        wrapper.vm.editField = 'Booking Details';
        wrapper.vm.currBookingDetails.Booking.Status =
            BookingStatus.BookingCancelled;
        await wrapper.vm.$nextTick();

        wrapper.vm.saveField();
        expect(wrapper.vm.isBookingCancelModalOpen).toBe(true);

        wrapper.vm.toggleBookingCancelReason('SO purchased vehicle', true);
        wrapper.vm.submitBookingCancel();

        expect(wrapper.vm.currBookingDetails.Booking.Remark).toMatch(
            /^Test remark\ncancel reason : SO purchased vehicle \[\d+\/\d{2}\]$/,
        );
        expect(wrapper.emitted('update-booking-details')).toHaveLength(1);
        expect(wrapper.vm.editField).toBeNull();
        expect(wrapper.vm.isBookingCancelModalOpen).toBe(false);
        expect(wrapper.vm.bookingCancelReason).toBe('');
        expect(wrapper.vm.selectedBookingCancelReasons).toEqual([]);
    });

    it('resets modal state and restores status when cancel modal is closed', async () => {
        wrapper.vm.editField = 'Booking Details';
        wrapper.vm.currBookingDetails.Booking.Status =
            BookingStatus.BookingCancelled;
        await wrapper.vm.$nextTick();

        wrapper.vm.saveField();
        wrapper.vm.toggleBookingCancelReason('Expected short term', true);
        wrapper.vm.closeBookingCancelModal();

        expect(wrapper.vm.isBookingCancelModalOpen).toBe(false);
        expect(wrapper.vm.bookingCancelReason).toBe('');
        expect(wrapper.vm.selectedBookingCancelReasons).toEqual([]);
        expect(wrapper.vm.currBookingDetails.Booking.Status).toBe(
            BookingStatus.BookingConfirmed,
        );
        expect(wrapper.emitted('update-booking-details')).toBeFalsy();
    });

    it('hides "Rent Due" for non-admin users but allows "Visiting"', () => {
        const { wrapper: nonAdminWrapper } = factory(false, true);
        const options = nonAdminWrapper.vm.availableBookingStatusOptions;
        const hasRentDue = options.some(
            (opt) => opt.value === BookingStatus.BookingRentDue,
        );
        const hasVisiting = options.some(
            (opt) => opt.value === BookingStatus.BookingVisiting,
        );
        expect(hasRentDue).toBe(false);
        expect(hasVisiting).toBe(true);
    });

    it('shows "Rent Due" and "Visiting" status options for Admin users', () => {
        const { wrapper: adminWrapper } = factory(true, false);
        const options = adminWrapper.vm.availableBookingStatusOptions;
        const hasRentDue = options.some(
            (opt) => opt.value === BookingStatus.BookingRentDue,
        );
        const hasVisiting = options.some(
            (opt) => opt.value === BookingStatus.BookingVisiting,
        );
        expect(hasRentDue).toBe(true);
        expect(hasVisiting).toBe(true);
    });
});
