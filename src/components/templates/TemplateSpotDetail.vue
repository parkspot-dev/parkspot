<template>
    <BodyWrapper>
        <div>
            <!-- image gallery -->
            <ImageGallery
                :images="displayImages"
                :location-name="locationName"
                :removable="false"
            ></ImageGallery>
            <!-- Rate Card Organism -->
            <div class="rate-card-container">
                <SpotRateCard
                    class="card-position"
                    :is-admin="isAdmin"
                    @open-booking-modal="openBookingModal"
                    @update-rent="saveRent"
                ></SpotRateCard>
            </div>
            <div class="spot-detail-main-description">
                <div class="title-container">
                    <h1>{{ spotDetails.Name }}</h1>
                    <AtomIcon
                        v-if="isAdmin"
                        icon="delete"
                        type=""
                        size="is-medium"
                        class="delete-btn"
                        @click="confirmDeleteSpot"
                    />
                </div>
                <div>
                    <p class="editable-label">
                        Address:
                        <span
                            v-if="isAdmin && !isEditingAddress"
                            class="material-symbols-outlined edit-icon"
                            @click="isEditingAddress = true"
                        >
                            edit
                        </span>
                    </p>

                    <!-- View mode -->
                    <div v-if="!isEditingAddress">
                        <p>{{ spotDetails.Address }}</p>
                        <p>{{ spotDetails.Area }}</p>
                        <p>{{ spotDetails.City }}</p>
                    </div>

                    <div v-else>
                        <AtomTextarea v-model="editableAddress" :row-no="3" />
                        <div class="edit-actions">
                            <AtomButton size="is-medium" @click="saveAddress">
                                Save
                            </AtomButton>
                            <AtomButton
                                size="is-medium"
                                type="is-light"
                                @click="cancelAddressEdit"
                            >
                                Cancel
                            </AtomButton>
                        </div>
                    </div>
                </div>
            </div>

            <div>
                <hr />
                <div
                    v-if="
                        spotDetails.Facilities &&
                        spotDetails.Facilities.length > 0
                    "
                    class="spot-detail-amenities"
                >
                    <h2>What this place offers?</h2>
                    <div class="facilities-grid">
                        <div
                            v-for="facility in spotDetails.Facilities"
                            :key="facility.FacilityID"
                            class="facility-card"
                        >
                            <span class="material-symbols-outlined">
                                {{ facility.IconURL }}
                            </span>
                            <div class="facility-text">
                                <div>{{ facility.Name }}</div>
                            </div>
                        </div>
                    </div>
                </div>
                <hr />
            </div>
            <div class="spot-detail-map">
                <h2>How to get here?</h2>
                <div class="warning">
                    <span class="material-symbols-outlined"> warning </span>
                    The provided address is for reference only. For the exact
                    location, book the spot now and our team will share the
                    precise address with you!
                </div>
                <MapContainer
                    :center="center"
                    :spot-details="selectedSpot[0]"
                    :zoom="13"
                    class="sdp-map"
                >
                </MapContainer>
            </div>

            <hr style="width: 100%" />
            <div class="spot-detail-things">
                <h2>Things to Know</h2>
                <p>
                    ParkSpot does the KYC of the Parking Spot Owner. But, before
                    you park your vehicle, please verify the facts claimed by
                    the owner.
                </p>
                <InfographicSteps></InfographicSteps>
            </div>

            <!-- only for agents -->
            <div class="only-to-agent">
                <div v-if="ownerInfoDetails.UserName" class="spot-detail-owner">
                    <hr style="width: 100%" />
                    <h2>Owner Info Details</h2>
                    <div class="spot-detail-owner-body">
                        <div>
                            <table>
                                <tbody>
                                    <tr>
                                        <td>Apartment</td>
                                        <td class="account-cell">
                                            <template
                                                v-if="!isEditingApartment"
                                            >
                                                <span class="account-text">
                                                    {{
                                                        spotDetails.ApartmentName?.trim() ||
                                                        'No apartment name'
                                                    }}
                                                </span>
                                                <span
                                                    class="edit-icon"
                                                    :class="{
                                                        disabled:
                                                            editField !==
                                                                null &&
                                                            editField !==
                                                                'Apartment',
                                                    }"
                                                    @click="
                                                        enableEdit('Apartment')
                                                    "
                                                >
                                                    <AtomIcon
                                                        :icon="'pencil'"
                                                    />
                                                </span>
                                            </template>
                                            <div v-else class="apartment-edit">
                                                <AtomInput
                                                    v-model="editableApartment"
                                                    :size="'is-small'"
                                                    placeholder="Enter apartment name"
                                                />
                                                <div class="edit-actions">
                                                    <AtomButton
                                                        size="is-small"
                                                        @click="saveApartment"
                                                    >
                                                        Save
                                                    </AtomButton>
                                                    <AtomButton
                                                        size="is-small"
                                                        type="is-light"
                                                        @click="
                                                            cancelApartmentEdit
                                                        "
                                                    >
                                                        Cancel
                                                    </AtomButton>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.FullName">
                                        <td>FullName</td>
                                        <td>{{ ownerInfoDetails.FullName }}</td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.Mobile">
                                        <td>Mobile</td>
                                        <td>{{ ownerInfoDetails.Mobile }}</td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.AlternateMobile">
                                        <td>Alternate Mobile</td>
                                        <td>
                                            {{
                                                ownerInfoDetails.AlternateMobile
                                            }}
                                        </td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.City">
                                        <td>City</td>
                                        <td>{{ ownerInfoDetails.City }}</td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.EmailID">
                                        <td>EmailID</td>
                                        <td>{{ ownerInfoDetails.EmailID }}</td>
                                    </tr>
                                    <tr v-if="ownerInfoDetails.KYCStatus">
                                        <td>KYCStatus</td>
                                        <td>
                                            {{
                                                getKYCStatus(
                                                    ownerInfoDetails.KYCStatus,
                                                )
                                            }}
                                        </td>
                                    </tr>
                                    <tr v-if="spotDetails.UpdatedAt">
                                        <td>Last Call Date</td>
                                        <td>
                                            <AtomDatePicker
                                                :assigned-date="
                                                    spotDetails.LastCallDate
                                                "
                                                :size="'is-small'"
                                                @changed="
                                                    (date) =>
                                                        changeLastCallDate(date)
                                                "
                                            >
                                            </AtomDatePicker>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>Remark</td>
                                        <td>
                                            <AtomTextarea
                                                v-model="spotDetails.Remark"
                                                :row-no="2"
                                                @changed="changeRemark"
                                            />
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>Account</td>
                                        <td class="account-cell">
                                            <span class="account-text">
                                                {{
                                                    paymentDetails || 'Not Set'
                                                }}
                                            </span>

                                            <span
                                                class="edit-icon"
                                                :class="{
                                                    disabled:
                                                        editField !== null &&
                                                        editField !==
                                                            'Account Information',
                                                }"
                                                @click="
                                                    enableEdit(
                                                        'Account Information',
                                                    )
                                                "
                                            >
                                                <AtomIcon :icon="'pencil'" />
                                            </span>
                                        </td>
                                    </tr>

                                    <tr v-if="ownerInfoDetails.UserName">
                                        <td>UserName</td>
                                        <td>{{ ownerInfoDetails.UserName }}</td>
                                    </tr>
                                    <tr v-if="isAdmin">
                                        <td>Image Uploads</td>
                                        <td>
                                            <div class="form-field">
                                                <ImageUpload
                                                    v-model:images="
                                                        updatedImages
                                                    "
                                                />
                                            </div>

                                            <AtomButton @click="saveImages">
                                                Save Images
                                            </AtomButton>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="btn-group">
                            <div class="goto-btn">
                                <AtomButton
                                    @click="
                                        goToInterestedVO([
                                            spotDetails.Lat,
                                            spotDetails.Long,
                                        ])
                                    "
                                >
                                    Interested VO's
                                </AtomButton>
                            </div>
                            <div v-if="isAvailable" class="goto-btn">
                                <AtomButton @click="changeAvailability(-1)">
                                    Mark Rented
                                </AtomButton>
                            </div>
                            <div v-if="!isAvailable" class="goto-btn">
                                <AtomButton @click="changeAvailability(1)">
                                    Mark Available
                                </AtomButton>
                            </div>
                        </div>
                    </div>
                </div>
                <div v-if="spotInProgressBookings" class="in-progress-bookings">
                    <hr style="width: 100%" />
                    <h2>In-progress Bookings</h2>
                    <div class="table-container">
                        <table class="styled-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Status</th>
                                    <th>Agent Name</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="booking in spotInProgressBookings"
                                    :key="booking.ID"
                                >
                                    <td>
                                        <a
                                            :href="
                                                getBookingDetailURL(booking.ID)
                                            "
                                            target="_blank"
                                        >
                                            {{ booking.ID }}
                                        </a>
                                    </td>
                                    <td>
                                        <span
                                            :class="{
                                                active:
                                                    booking.Status ===
                                                        BookingStatus.BookingConfirmed ||
                                                    booking.Status ===
                                                        BookingStatus.BookingRentDue,
                                                visit:
                                                    booking.Status ===
                                                        BookingStatus.BookingPaymentPending ||
                                                    booking.Status ===
                                                        BookingStatus.BookingVisiting ||
                                                    booking.Status ===
                                                        BookingStatus.BookingScheduleVisit,
                                            }"
                                        >
                                            {{
                                                getBookingStatusLabel(
                                                    booking.Status,
                                                )
                                            }}
                                        </span>
                                    </td>
                                    <td>{{ booking.AgentFullName }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="rate-card-container-mobile">
                <hr style="width: 100%; margin-top: 80px" />
            </div>
        </div>
        <BookingModal
            v-if="showBookingModal"
            ref="bookingModal"
            :initial-data="prefilledData"
            @close="showBookingModal = false"
            @submitted="handleBookingSubmit"
            @guest="handleGuestBooking"
            @login="handleLoginFromModal"
        />
        <LoaderModal v-if="showLoader" />
        <OrganismAccountInformation
            v-if="showAccountModal"
            :existing-account="$store.state.sdp.spotDetails?.Account"
            :username="ownerInfoDetails.UserName"
            @close="closeAccountModal"
            @saved="handleAccountSaved"
            @error="handleAccountError"
        />
    </BodyWrapper>
</template>

<script>
import BodyWrapper from '../extras/BodyWrapper.vue';
import SpotRateCard from '@/components/organisms/OrganismSpotRateCard.vue';
import MapContainer from '@/components/extras/MapContainer.vue';
import ImageGallery from '../organisms/OrganismImageGallery.vue';
import InfographicSteps from '../molecules/MoleculeInfographicSteps.vue';
import AtomButton from '@/components/atoms/AtomButton.vue';
import AtomDatePicker from '../atoms/AtomDatePicker.vue';
import AtomInput from '../atoms/AtomInput.vue';
import BookingModal from '@/components/organisms/OrganismBookingModal.vue';
import {
    BookingStatus,
    getBookingStatusLabel,
    getKYCStatusLabel,
} from '@/constant/enums';
import { mapState, mapActions } from 'vuex';
import AtomTextarea from '../atoms/AtomTextarea.vue';
import LoaderModal from '../extras/LoaderModal.vue';
import ImageUpload from '../global/ImageUpload.vue';
import AtomIcon from '../atoms/AtomIcon.vue';
import OrganismAccountInformation from '../organisms/OrganismAccountInformation.vue';
import { track, EVENTS, LEAD_TYPES } from '@/lib/analytics';

// Phase 2.5: best-effort phone normalization for Enhanced Conversions.
// GTM's "User-provided data" field will hash this client-side, so we just
// ensure a consistent E.164 form. parkspot stores Indian numbers; if a
// number lacks a `+` prefix we assume India and prepend `+91` after
// stripping any leading zero.
function normalizeE164(raw) {
    if (!raw) return '';
    const trimmed = String(raw).trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('+')) return trimmed.replace(/\s+/g, '');
    const digits = trimmed.replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('91') && digits.length > 10) return `+${digits}`;
    const local = digits.replace(/^0+/, '');
    return `+91${local}`;
}

// Cashfree retries, double-clicks on Submit, and back-button revisits
// could all re-fire `generate_lead`. We dedupe per-key in
// sessionStorage so the spend stays correct. Wrapped in try/catch
// because Safari ITP and embedded webviews occasionally throw on
// sessionStorage access (private mode, storage quota).
const FIRED_LEADS_KEY = 'parkspot_fired_leads';

function readFiredSet(storageKey) {
    if (typeof window === 'undefined') return new Set();
    try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
        return new Set();
    }
}

function writeFiredSet(storageKey, set) {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(
            storageKey,
            JSON.stringify(Array.from(set)),
        );
    } catch {
        // Ignore storage errors — dedup is a defense, not a guarantee.
    }
}

function markLeadFired(dedupKey) {
    const set = readFiredSet(FIRED_LEADS_KEY);
    if (set.has(dedupKey)) return false;
    set.add(dedupKey);
    writeFiredSet(FIRED_LEADS_KEY, set);
    return true;
}
export default {
    name: 'TemplateSpotDetail',
    components: {
        BodyWrapper,
        SpotRateCard,
        MapContainer,
        ImageGallery,
        InfographicSteps,
        AtomButton,
        AtomDatePicker,
        AtomInput,
        AtomTextarea,
        BookingModal,
        LoaderModal,
        ImageUpload,
        AtomIcon,
        OrganismAccountInformation,
    },
    emits: [
        'goToSearchPortal',
        'changeAvailability',
        'changeLastCallDate',
        'changeRemark',
        'account-updated',
    ],
    data() {
        return {
            BookingStatus: BookingStatus,
            showBookingModal: false,
            showLoader: false,
            bookingIntent: false,
            tempBookingForm: {},
            updatedImages: [],
            emailWatcher: null,
            editField: null,
            showAccountModal: false,
            isEditingAddress: false,
            editableAddress: '',
            isEditingApartment: false,
            editableApartment: '',
        };
    },

    computed: {
        ...mapState('sdp', [
            'images',
            'thumbnail',
            'center',
            'isAvailable',
            'ownerInfoDetails',
            'paymentDetails',
            'selectedSpot',
            'spotDetails',
            'spotInProgressBookings',
        ]),
        ...mapState('user', ['isAdmin']),
        locationName() {
            return this.selectedSpot.length > 0
                ? this.selectedSpot[0].Name
                : '';
        },
        displayImages() {
            if (this.images && this.images.length) {
                return this.images;
            } else if (this.thumbnail && this.thumbnail.length) {
                return this.thumbnail;
            } else {
                return [];
            }
        },
        isLoggedIn() {
            return !!this.$store?.state?.user?.user;
        },
        userProfile() {
            return this.$store?.state?.user?.userProfile || {};
        },
        prefilledData() {
            const profile = this.userProfile || {};
            const temp = this.tempBookingForm || {};

            return {
                fullName: profile.FullName || temp.fullName || '',
                email: profile.EmailID || temp.email || '',
                mobile: profile.Mobile || temp.mobile || '',
                vehicleNo: temp.vehicleNo || '',
            };
        },
    },
    watch: {
        spotDetails: {
            immediate: true,
            handler(val) {
                if (val?.Address) {
                    this.editableAddress = val.Address;
                }
                this.editableApartment = val?.ApartmentName || '';
            },
        },
        isLoggedIn(val) {
            if (val && this.bookingIntent) {
                this.bookingIntent = false;

                this.$nextTick(() => {
                    this.showBookingModal = true;
                });
            }
        },
        images: {
            immediate: true,
            deep: true,
            handler(newImages) {
                if (!newImages || !newImages.length) return;

                // map backend images → ImageUpload format
                this.updatedImages = newImages.map((img) => ({
                    id: img.SiteImageID,
                    preview: img.ImageURL,
                    file: null,
                    isNew: false,
                }));
            },
        },
    },
    beforeUnmount() {
        this.emailWatcher?.();
    },

    methods: {
        ...mapActions('bookingPortal', [
            'createTentativeBooking',
            'createContactLead',
        ]),
        ...mapActions('sdp', [
            'updateImages',
            'updateAddress',
            'updateApartmentName',
            'updateRent',
            'deleteSpot',
        ]),

        goToInterestedVO(latLng) {
            this.$emit('goToSearchPortal', latLng);
        },
        changeAvailability(availableCount) {
            this.$emit('changeAvailability', availableCount);
        },
        changeLastCallDate(lastCallDate) {
            this.$emit('changeLastCallDate', lastCallDate);
        },
        changeRemark(remark) {
            this.$emit('changeRemark', remark);
        },
        getKYCStatus(kycStatus) {
            return getKYCStatusLabel(kycStatus);
        },
        getBookingDetailURL(bookingID) {
            return `${window.location.origin}/internal/booking-portal?bookingId=${bookingID}`;
        },
        getBookingStatusLabel(bookingStatus) {
            return getBookingStatusLabel(bookingStatus);
        },
        async handleBookingSubmit(form) {
            if (!this.isLoggedIn) return;

            try {
                this.showLoader = true;

                const formatDate = (date) => {
                    const yyyy = date.getFullYear();
                    const mm = String(date.getMonth() + 1).padStart(2, '0');
                    const dd = String(date.getDate()).padStart(2, '0');
                    const hh = String(date.getHours()).padStart(2, '0');
                    const min = String(date.getMinutes()).padStart(2, '0');

                    return `${yyyy}${mm}${dd}t${hh}${min}`;
                };

                const startTime = formatDate(new Date());

                const endDate = new Date();
                endDate.setMonth(endDate.getMonth() + 1);
                const endTime = formatDate(endDate);

                const apiResponse = await this.createTentativeBooking({
                    SiteID: this.spotDetails.SiteID,
                    StartTime: startTime,
                    EndTime: endTime,

                    UserInfo: {
                        Name: form.fullName,
                        Mobile: form.mobile,
                        EmailID: form.email,
                        VehicleNo: form.vehicleNo || '',
                    },

                    Fee: {
                        Rent: this.spotDetails.Rate,
                        ConvenienceFee: 500,
                    },

                    PaymentEnv: 0,
                });

                // Booking-funnel step 8 (auth path): the PRIMARY Google
                // Ads conversion. Email/phone come from the user store
                // (the auth modal does not re-collect them). If the
                // backend's tentative-booking response includes a
                // booking/lead id, forward it as `transaction_id` per
                // plan.md Appendix B Q10 — otherwise omit the field.
                const profile = this.userProfile || {};
                const authEmail = profile.EmailID || form.email || '';
                const authPhone = profile.Mobile || form.mobile || '';
                const bookingId =
                    apiResponse?.BookingID ||
                    apiResponse?.bookingId ||
                    apiResponse?.ID ||
                    apiResponse?.id ||
                    null;
                const dedupKey = bookingId
                    ? `booking_${LEAD_TYPES.TENTATIVE_BOOKING_AUTH}_${bookingId}`
                    : `booking_${LEAD_TYPES.TENTATIVE_BOOKING_AUTH}_${this.spotDetails.SiteID}_${startTime}`;
                if (markLeadFired(dedupKey)) {
                    const params = {
                        funnel_name: 'booking',
                        step_index: 8,
                        lead_type: LEAD_TYPES.TENTATIVE_BOOKING_AUTH,
                        value: 750,
                        currency: 'INR',
                        items: [
                            {
                                item_id: this.spotDetails.SiteID,
                                item_name: this.spotDetails.Name,
                                price: this.spotDetails.Rate,
                            },
                        ],
                        enhanced_conversion_data: {
                            email_address: authEmail,
                            phone_number: normalizeE164(authPhone),
                        },
                        // Analytics-only: spot price for segmentation,
                        // distinct from the locked ₹750 conversion value.
                        item_price: this.spotDetails.Rate,
                    };
                    if (bookingId) params.transaction_id = String(bookingId);
                    track(EVENTS.GENERATE_LEAD, params);
                }

                this.showLoader = false;

                this.$buefy.toast.open({
                    message: 'Booking request submitted successfully',
                    type: 'is-success',
                    duration: 5000,
                });

                setTimeout(() => {
                    this.$router.push('/profile/my-bookings?tab=Request');
                }, 500);
            } catch (err) {
                this.showLoader = false;

                this.$buefy.toast.open({
                    message: err?.message || 'Booking failed',
                    type: 'is-danger',
                    duration: 5000,
                });
            }
        },
        openBookingModal() {
            // Booking-funnel step 6: begin_checkout on modal open. Fire
            // before flipping `showBookingModal` so the event ordering
            // (begin_checkout → form_start → generate_lead) reads
            // cleanly in GA4 funnel exploration.
            if (this.spotDetails && this.spotDetails.SiteID) {
                track(EVENTS.BEGIN_CHECKOUT, {
                    funnel_name: 'booking',
                    step_index: 6,
                    value: this.spotDetails.Rate,
                    currency: 'INR',
                    items: [
                        {
                            item_id: this.spotDetails.SiteID,
                            item_name: this.spotDetails.Name,
                            price: this.spotDetails.Rate,
                        },
                    ],
                });
            }
            this.showBookingModal = true;
        },

        async handleGuestBooking(form) {
            try {
                this.showLoader = true;

                await this.createContactLead({
                    User: {
                        FullName: form.fullName,
                        EmailID: form.email,
                        Mobile: form.mobile,
                    },
                    Comments: `Guest booking from spot detail page | Vehicle: ${form.vehicleNo || 'NA'}`,
                });

                // Booking-funnel step 8 (guest path): the PRIMARY Ads
                // conversion for unauthenticated users. PII goes only
                // inside enhanced_conversion_data (GTM hashes
                // client-side). Dedup is keyed on email+spot to defend
                // against double-clicks; no booking id is returned by
                // /contact.
                const dedupKey = `booking_${LEAD_TYPES.TENTATIVE_BOOKING_GUEST}_${this.spotDetails.SiteID}_${form.email || form.mobile || ''}`;
                if (markLeadFired(dedupKey)) {
                    track(EVENTS.GENERATE_LEAD, {
                        funnel_name: 'booking',
                        step_index: 8,
                        lead_type: LEAD_TYPES.TENTATIVE_BOOKING_GUEST,
                        value: 500,
                        currency: 'INR',
                        items: [
                            {
                                item_id: this.spotDetails.SiteID,
                                item_name: this.spotDetails.Name,
                                price: this.spotDetails.Rate,
                            },
                        ],
                        enhanced_conversion_data: {
                            email_address: form.email,
                            phone_number: normalizeE164(form.mobile),
                        },
                        // Analytics-only metadata, not the conversion value.
                        item_price: this.spotDetails.Rate,
                    });
                }

                this.showLoader = false;
                this.showBookingModal = false;

                this.$buefy.toast.open({
                    message: 'We will get you in 12 hours.',
                    type: 'is-success',
                    duration: 5000,
                });
            } catch (err) {
                this.showLoader = false;

                this.$refs.bookingModal?.resetLoader();

                this.$buefy.toast.open({
                    message: err?.message || 'Request failed',
                    type: 'is-danger',
                    duration: 5000,
                });
            }
        },
        handleLoginFromModal(form) {
            this.tempBookingForm = form;
            this.bookingIntent = true;
            this.showBookingModal = false;

            this.$store.commit('user/update-login-modal', true);
        },
        saveImages() {
            this.updateImages(this.updatedImages);
        },
        enableEdit(fieldName) {
            if (this.editField && this.editField !== fieldName) return;

            this.editField = fieldName;

            if (fieldName === 'Account Information') {
                this.showAccountModal = true;
            } else if (fieldName === 'Apartment') {
                this.editableApartment = this.spotDetails.ApartmentName || '';
                this.isEditingApartment = true;
            }
        },
        closeAccountModal() {
            this.showAccountModal = false;
            this.editField = null;
        },

        async handleAccountSaved(account) {
            this.showLoader = true;

            this.$store.commit('sdp/update-account-details', account);
            await this.$store.dispatch('sdp/setPaymentDetails', account);

            this.showAccountModal = false;
            this.editField = null;
            this.$emit('account-updated');

            this.$buefy.toast.open({
                message: 'Account updated successfully',
                type: 'is-success',
                duration: 5000,
            });

            this.showLoader = false;
        },
        saveAddress() {
            this.spotDetails.Address = this.editableAddress;
            this.isEditingAddress = false;
            this.updateAddress(this.editableAddress);
        },
        cancelAddressEdit() {
            this.editableAddress = this.spotDetails.Address;
            this.isEditingAddress = false;
        },
        saveApartment() {
            const trimmedApartment = this.editableApartment.trim();
            this.spotDetails.ApartmentName = trimmedApartment;
            this.isEditingApartment = false;
            this.editField = null;
            this.updateApartmentName(trimmedApartment);
        },
        cancelApartmentEdit() {
            this.editableApartment = this.spotDetails.ApartmentName || '';
            this.isEditingApartment = false;
            this.editField = null;
        },
        saveRent(newRent) {
            this.updateRent(newRent);
        },
        handleAccountError(msg) {
            this.showAccountModal = false;
            this.editField = null;

            this.$buefy.toast.open({
                message: msg,
                type: 'is-danger',
                duration: 5000,
            });
        },
        confirmDeleteSpot() {
            this.$buefy.dialog.prompt({
                title: 'Delete Spot',
                message: 'Please specify the reason for deleting this site',
                size: 'is-medium',
                inputAttrs: {
                    type: 'textarea',
                    rows: 3,
                    required: true,
                    placeholder: 'Enter reason for deleting this site',
                    onInvalid: (e) => {
                        e.target.setCustomValidity(
                            'Please enter a reason for deleting this site',
                        );
                    },
                    onInput: (e) => {
                        e.target.setCustomValidity('');
                    },
                },
                confirmText: 'Delete',
                type: 'is-danger',
                cancelType: 'is-primary',
                hasIcon: true,
                icon: 'alert-circle',
                ariaRole: 'dialog',
                ariaModal: true,
                onConfirm: async (reason) => {
                    try {
                        this.showLoader = true;
                        await this.deleteSpot(reason);
                        this.showLoader = false;
                        this.$buefy.toast.open({
                            message: 'Spot deleted successfully',
                            type: 'is-success',
                            duration: 5000,
                        });
                        this.$router.push('/');
                    } catch (err) {
                        this.showLoader = false;
                        this.$buefy.toast.open({
                            message: err?.message || 'Failed to delete spot',
                            type: 'is-danger',
                            duration: 5000,
                        });
                    }
                },
            });
        },
    },
};
</script>

<style lang="scss">
hr {
    width: 600px;

    @media only screen and (max-width: 1024px) {
        max-width: 100%;
    }
}

div:has(> .spot-detail-map) {
    @media only screen and (max-width: 1024px) {
        display: flex;
        flex-direction: column;
    }
}

.spot-image-container {
    width: 100%;
    height: 400px;
    margin-bottom: 48px;
    margin-left: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--border-default);
    overflow: hidden;

    @media only screen and (max-width: 1024px) {
        margin-left: 0px;
    }

    img {
        height: 60vh;
    }
}

.rate-card-container {
    position: relative;

    @media only screen and (max-width: 1024px) {
        order: 1;
        position: relative;
        bottom: auto;
        left: auto;
        transform: none;
        display: flex;
        justify-content: center;
        margin: 32px 0 8px;
    }

    .card-position {
        position: absolute;
        top: 0;
        right: 0;

        @media only screen and (max-width: 1024px) {
            position: relative;
            top: auto;
            right: auto;
        }
    }
}

.rate-card-container-mobile {
    display: none;
}

.spot-detail-main-description {
    width: 600px;
    margin-left: 20px;

    @media only screen and (max-width: 1024px) {
        margin-left: 0px;
    }

    @media only screen and (max-width: 540px) {
        width: 335px;
    }

    .title-container {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 13px;

        h1 {
            font-size: 32px;
            font-weight: 500;
            color: black;
            margin: 0;
            line-height: 1.2;
        }

        .delete-btn {
            cursor: pointer;
            transform: translateY(3px);
            color: var(--parkspot-grey, #666666);
            transition: color 0.2s ease;
        }

        .delete-btn:hover {
            color: #d9534f;
        }
    }

    p {
        font-size: 16px;
        font-weight: 500;
    }
}

.spot-detail-amenities {
    max-width: 50%;
    padding: 20px;
}

h2 {
    color: black;
    font-size: 24px;
    font-weight: 500;
    margin-bottom: 26px;
}

.facilities-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    justify-content: flex-start;
    margin-top: 16px;
}

.facility-card {
    align-items: center;
    border-radius: 10px;
    border: 1px solid hsla(141, 93%, 30%, 0.442);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.316);
    display: flex;
    flex: 1 1 calc(33.333% - 20px);
    gap: 10px;
    justify-content: start;
    max-width: calc(33.333% - 20px);
    padding: 16px;
    text-align: center;
    transition: transform 0.2s ease;
}

.facility-card:hover {
    transform: translateY(-4px);
}

.facility-icon {
    height: 48px;
    margin-bottom: 12px;
    width: 48px;
}

.facility-text {
    color: var(--secondary-color);
    font-size: 14px;
    font-weight: bold;
}

.material-symbols-outlined {
    color: hsl(141, 93%, 30%);
}

@media screen and (max-width: 768px) {
    .facility-card {
        flex: 1 1 calc(50% - 20px);
        max-width: calc(50% - 20px);
    }

    .spot-detail-amenities {
        max-width: 100%;
    }
}

@media screen and (max-width: 480px) {
    .facility-card {
        flex: 1 1 100%;
        max-width: 100%;
    }
}

.spot-detail-map {
    margin: 150px 0 0 20px;
    @media only screen and (max-width: 1024px) {
        margin: 0;
    }

    h2 {
        font-size: 24px;
        font-weight: 500;
        margin-bottom: 26px;
        color: black;
    }

    .sdp-map {
        border: 1px solid black;
    }
}

@media only screen and (max-width: 1024px) {
    .spot-detail-map + hr {
        order: 2;
    }
}

.spot-detail-things {
    margin-left: 20px;

    @media only screen and (max-width: 1024px) {
        order: 2;
        margin-left: 0;
    }

    h2 {
        font-size: 24px;
        font-weight: 500;
        margin-bottom: 26px;
        color: black;
    }

    p {
        font-size: 20px;
    }
}

.only-to-agent {
    display: flex;
    flex-direction: row;
    gap: 80px;
    justify-content: space-between;
    padding: 60px 0;

    @media only screen and (max-width: 1024px) {
        order: 2;
    }
}

@media (max-width: 768px) {
    .only-to-agent {
        flex-direction: column;
        gap: 40px;
    }
}

.spot-detail-owner {
    display: flex;
    flex-direction: column;
    margin-left: 20px;

    h2 {
        color: black;
        font-size: 24px;
        font-weight: 500;
        margin-bottom: 26px;
    }

    p {
        font-size: 20px;
    }

    .spot-detail-owner-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
        vertical-align: middle;
    }

    .btn-group {
        display: flex;
        justify-content: flex-start;
        gap: 20px;

        .goto-btn {
            margin-top: 10px;
        }
    }

    table,
    th,
    td {
        border: 1px solid;
        padding: 5px;
    }

    @media only screen and (max-width: 768px) {
        margin-left: 0;
        width: 100%;
        max-width: 100%;

        .spot-detail-owner-body {
            width: 100%;

            > div:first-child {
                width: 100%;
                overflow-x: auto;
            }
        }

        table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
        }

        td {
            word-break: break-word;
            overflow-wrap: anywhere;
            vertical-align: middle;

            &:first-child {
                width: 34%;
            }
        }

        .account-text {
            min-width: 0;
            word-break: break-word;
            overflow-wrap: anywhere;
        }

        .btn-group {
            flex-wrap: wrap;
            gap: 10px;
        }
    }
}

.in-progress-bookings {
    display: flex;
    flex-direction: column;
    justify-content: start;
    justify-items: start;
    width: 100%;

    h2 {
        color: black;
        font-size: 24px;
        font-weight: 500;
        margin-bottom: 26px;
    }
}

.table-container {
    height: 340px;
    overflow-y: scroll;
    width: 100%;
}

.styled-table {
    border-collapse: collapse;
    border-radius: 10px;
    box-shadow: 0px 4px 10px rgba(0, 0, 0, 0.1);
    overflow: hidden;
    width: 100%;
}

.styled-table th,
.styled-table td {
    border: 1px solid #ddd;
    padding: 12px;
    text-align: center;
}

.styled-table thead {
    background-color: var(--primary-color);
    color: var(--parkspot-white);
    font-weight: bold;
}

.active,
.visit {
    padding: 8px 12px;
    border-radius: 20px;
    font-size: 12px;
}

.active {
    background-color: rgba(255, 0, 0, 0.278);
    color: red;
}

.visit {
    background-color: hsla(141, 53%, 53%, 0.256);
    color: hsl(141, 93%, 30%);
}

.warning {
    display: flex;
    margin-bottom: 20px;
    margin-top: -20px;

    span {
        color: red;
    }
}

.edit-icon {
    margin-left: 8px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    color: var(--background-color);
}

.disabled {
    cursor: not-allowed;
    opacity: 0.5;
}

.disabled * {
    fill: var(--parkspot-grey) !important;
}

.account-cell {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.account-text {
    flex: 1;
}

.apartment-edit {
    flex: 1;
}

.edit-actions {
    display: flex;
    gap: 8px;
    margin-top: 6px;
}

.delete-spot-modal {
    width: 560px;
    max-width: 90vw;

    .delete-prompt-message {
        font-size: 16px;
        font-weight: 500;
        margin-bottom: 12px;
        color: black;
    }
}

.dialog {
    .modal-card {
        width: 560px;
        max-width: 90vw;
    }

    .modal-card-foot {
        .button:first-child {
            background-color: var(--primary-color) !important;
            color: var(--parkspot-black) !important;
            border-color: transparent !important;
            border-radius: var(--border-default, 8px) !important;
            font-weight: 500 !important;

            &:hover {
                filter: brightness(0.95) !important;
            }
        }

        .button.is-danger {
            border-radius: var(--border-default, 8px) !important;
            font-weight: 500 !important;
            background-color: var(--parkspot-red) !important;
            color: var(--parkspot-white) !important;
            transition:
                background-color 0.2s ease,
                opacity 0.2s ease;
        }
    }

    &:has(textarea:placeholder-shown) .modal-card-foot .button.is-danger,
    &:has(input:placeholder-shown) .modal-card-foot .button.is-danger {
        background-color: var(--grey-shade) !important;
        opacity: 0.8;
    }
}
</style>
