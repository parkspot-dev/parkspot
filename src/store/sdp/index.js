import { mayaClient } from '@/services/api';
import { getPaymentAppLabel } from '@/utils/paymentUtils';
import ImageUploadService from '@/services/ImageUploadService';

const UPDATE_SITE_ENDPOINT = '/owner/update-site';
const state = {
    center: null,
    images: [],
    isAvailable: false,
    loading: true,
    ownerInfoDetails: null,
    paymentDetails: '',
    selectedSpot: [],
    spotInProgressBookings: [],
    spotDetails: null,
    thumbnail: [],
    title: '',
};

const getters = {};

const mutations = {
    'update-spot-details'(state, spotDetails) {
        state.spotDetails = spotDetails;
    },

    'update-owner-info-details'(state, ownerInfoDetails) {
        state.ownerInfoDetails = ownerInfoDetails;
    },

    'update-selected-spot'(state, spot) {
        state.selectedSpot = [];
        state.selectedSpot = [...state.selectedSpot, spot];
    },

    'update-is-available'(state, available) {
        if (available > 0) {
            state.isAvailable = true;
        } else {
            state.isAvailable = false;
        }
    },

    'update-loading'(state, loading) {
        state.loading = loading;
    },

    'update-image'(state, images) {
        state.images = [];
        state.images = images.map((img) => img.ImageURL);
    },

    'update-thumbnail-image'(state, image) {
        // Spots without photos send SiteImageURI: "". Keep thumbnail empty
        // so the page doesn't pass [""] to the gallery.
        state.thumbnail =
            typeof image === 'string' && image.trim() ? [image] : [];
    },

    'update-title'(state, title) {
        state.title = title;
    },

    'update-map-center'(state, center) {
        state.center = center;
    },

    'update-payment-info'(state, paymentDetails) {
        state.paymentDetails = paymentDetails;
    },

    'set-in-progress-bookings'(state, bookings) {
        state.spotInProgressBookings = bookings;
    },

    'set-site-images-and-last-call'(state, { images, lastCallDate }) {
        state.spotDetails.SiteImages = images;
        state.spotDetails.LastCallDate = lastCallDate;
    },

    'set-availability'(state, availableCount) {
        state.spotDetails.SlotsAvailable = availableCount;
        state.spotDetails.LastCallDate = new Date().toISOString();
    },

    'set-remark'(state, remark) {
        state.spotDetails.Remark = remark;
        state.spotDetails.LastCallDate = new Date().toISOString();
    },

    'update-spot-address'(state, address) {
        state.spotDetails.Address = address;
    },

    'update-spot-apartment-name'(state, apartmentName) {
        state.spotDetails.ApartmentName = apartmentName;
    },

    'update-spot-rent'(state, rent) {
        state.spotDetails.Rate = rent;
    },

    'update-account-details'(state, account) {
        state.spotDetails.Account = account;
    },
};

const actions = {
    async getSpotDetails({ commit, dispatch }, { spotId }) {
        commit('update-loading', true);
        const res = await mayaClient.get(`/site?site-id=${spotId}`);
        if (res.Site) {
            commit('update-spot-details', res.Site);
            commit('update-owner-info-details', res.User);
            commit('set-in-progress-bookings', res.Bookings);
            commit('update-account-details', res.Account);
            await dispatch('setPaymentDetails', res.Account);

            const spot = {
                ID: res.Site.SiteID,
                Name: res.Site.Name,
                Address: res.Site.Address,
                Lat: res.Site.Lat,
                Long: res.Site.Long,
                Rate: res.Site.Rate,
                Distance: 0, // res.Site.Distance
                SlotsAvailable: res.Site.SlotsAvailable > 0 ? true : false,
            };

            commit('update-map-center', [spot.Long, spot.Lat]);
            commit('update-selected-spot', spot);
            commit('update-is-available', res.Site['SlotsAvailable']);
            commit('update-loading', false);
            commit('update-image', res.Site['SiteImages']);
            commit('update-thumbnail-image', res.Site['SiteImageURI']);
            commit('update-title', res.Site['Name']);
        } else {
            throw res.DisplayMsg;
        }
    },

    // function to handle account Details extraction and commit
    async setPaymentDetails({ commit }, accountDetails) {
        if (!accountDetails) return;

        let paymentdetails = '';
        const paymentApp = getPaymentAppLabel(accountDetails.PaymentApp);

        if (accountDetails.BankAccountNumber && accountDetails.IFSCCode) {
            paymentdetails = `${accountDetails.BankAccountNumber}/${accountDetails.IFSCCode}`;
        } else if (accountDetails.UpiID) {
            paymentdetails = `${accountDetails.UpiID}/${paymentApp}`;
        } else if (accountDetails.Mobile) {
            paymentdetails = `${accountDetails.Mobile}/${paymentApp}`;
        }

        commit('update-payment-info', paymentdetails);
    },

    async updateAvailability({ state, commit }, availableCount) {
        commit('set-availability', availableCount);
        // Updating availability means agent connected with SO today.
        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateImages({ state, commit }, updatedImages) {
        const newImages = updatedImages.filter((img) => img.isNew && img.file);
        const existingImages = updatedImages.filter(
            (img) => !img.isNew && img.preview,
        );

        let allImageUrls = [];

        if (existingImages.length > 0) {
            allImageUrls = existingImages
                .map((img) => img.preview)
                .filter((url) => url && url.startsWith('http'));
        }

        if (newImages.length > 0) {
            const files = newImages.map((img) => img.file);

            const uploadResponse = await ImageUploadService.uploadImages(
                files,
                state.spotDetails.SiteID,
            );

            if (
                uploadResponse.success &&
                uploadResponse.urls &&
                uploadResponse.urls.length > 0
            ) {
                allImageUrls = [...allImageUrls, ...uploadResponse.urls];
            }
        }

        commit('set-site-images-and-last-call', {
            images: allImageUrls,
            lastCallDate: new Date().toISOString(),
        });

        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateLastCallDate({ state, commit }, lastCallDate) {
        commit('set-site-images-and-last-call', {
            images: state.spotDetails.SiteImages,
            lastCallDate,
        });

        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateRemark({ state, commit }, remark) {
        commit('set-site-images-and-last-call', {
            images: state.spotDetails.SiteImages,
            lastCallDate: new Date().toISOString(),
        });

        commit('set-remark', remark);

        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateAddress({ state, commit }, address) {
        commit('update-spot-address', address);
        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateApartmentName({ state, commit }, apartmentName) {
        commit('update-spot-apartment-name', apartmentName);
        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async updateRent({ state, commit }, rent) {
        commit('update-spot-rent', rent);
        await mayaClient.post(UPDATE_SITE_ENDPOINT, state.spotDetails);
    },

    async deleteSpot({ state }, reason) {
        if (!reason || !reason.trim()) {
            throw new Error('Reason is required');
        }
        if (!state.spotDetails || !state.spotDetails.SiteID) {
            throw new Error('No spot details found to delete');
        }
        const siteId = encodeURIComponent(state.spotDetails.SiteID);
        const siteName = encodeURIComponent(state.spotDetails.Name);
        const url = `/owner/site/${siteId}?site-name=${siteName}&reason=${encodeURIComponent(reason)}`;
        const res = await mayaClient.delete(url);
        if (res && res.DisplayMsg) {
            throw new Error(res.DisplayMsg);
        }
        return res;
    },
};

export default {
    namespaced: true,
    state,
    getters,
    mutations,
    actions,
};
