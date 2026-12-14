<template>
    <div class="search-portal-root">
        >
        <b-tabs v-if="userProfile.FullName" v-model="activeTabView">
            <b-tab-item label="Parking Request (VO/SO)">
                <div class="request-search-control">
                    <MoleculeSearchBox
                        placeholder="Mobile"
                        :initial-value="searchMobile"
                        @on-search="searchRequestWithMobile"
                        @clear-input="onClearMobileInput"
                    ></MoleculeSearchBox>
                </div>
                <TemplateSearchPortal
                    :parking-requests="parkingRequests"
                    :is-loading="loading"
                    :is-summary="true"
                    @update-request="updateRequest"
                    @to-srp="toSrp"
                ></TemplateSearchPortal>
            </b-tab-item>

            <b-tab-item label="Interested Request(VO)">
                <p></p>
                <MoleculeSearchBox
                    placeholder="Lat,Long"
                    :initial-value="SOLatLngInput"
                    @on-search="searchRequestWithLatLng"
                    @clear-input="onClearLatLngInput"
                ></MoleculeSearchBox>
                <TemplateSearchPortal
                    :is-loading="loading"
                    :parking-requests="interestedVOList"
                    @to-srp="toSrp"
                    @update-request="updateRequest"
                ></TemplateSearchPortal>
            </b-tab-item>
        </b-tabs>
    </div>
</template>
<script>
import TemplateSearchPortal from '../components/templates/TemplateSearchPortal.vue';
import { PAGE_TITLE } from '@/constant/constant';
import { mayaClient } from '@/services/api';
import { mapActions, mapState } from 'vuex';
import MoleculeSearchBox from '../components/molecules/MoleculeSearchBox.vue';
import { getActiveTabStatusLabel } from '../constant/enums';
import { sanitizeMobile } from '@/utils/sanitizeMobile';
import { reportError } from '@/telemetry';

export default {
    name: 'PageSearchPortal',
    components: {
        TemplateSearchPortal,
        MoleculeSearchBox,
    },
    metaInfo() {
        return {
            title: PAGE_TITLE.SEARCH_PORTAL,
            titleTemplate: PAGE_TITLE.TITLE_TEMPLATE + '%s',
        };
    },
    data() {
        return {
            isLoading: false,
            VOMobile: this.searchMobile,
            hasLoadedPortalData: false,
        };
    },
    computed: {
        ...mapState('searchPortal', [
            'activeTab',
            'SOLatLngInput',
            'searchMobile',
            'parkingRequests',
            'interestedVOList',
            'loading',
            'errorMessage',
            'hasError',
        ]),
        ...mapState('user', [
            'isAdmin',
            'isAgent',
            'isAuthReady',
            'userProfile',
        ]),
        activeTabView: {
            get() {
                return this.activeTab;
            },
            set(tabNo) {
                // Update activeTab with the selected tab number.
                // Clear the input field if it contains any value.
                this.updateActiveTab(tabNo);
                this.updateMobileInput('');
                this.updateSOLatLngInput('');
                this.$router.push({
                    path: this.$route.path,
                    query: { tab: getActiveTabStatusLabel(this.activeTab) },
                });
            },
        },
        SOLatLng: {
            get() {
                return this.SOLatLngInput;
            },
            set(LatLng) {
                this.updateSOLatLngInput(LatLng);
            },
        },
    },
    watch: {
        hasError(error) {
            if (error) {
                this.alertError(this.errorMessage);
            }
        },
        isAuthReady: 'loadPortalDataSafely',
        isAgent: 'loadPortalDataSafely',
    },
    mounted() {
        this.loadPortalDataSafely();
    },
    created() {
        const tab = this.$route.query['tab'];
        if (tab) {
            if (tab === 'interested-request') {
                this.updateActiveTab(1);
                if (this.$route.query['latlng']) {
                    const latlng = this.$route.query['latlng'];
                    this.updateSOLatLngInput(latlng);
                }
            } else {
                this.updateActiveTab(0);
                const mobile = this.$route.query['mobile'];
                if (mobile) {
                    this.updateMobileInput(mobile);
                }
            }
        } else {
            this.updateActiveTab(0);
            this.$router.push({
                path: this.$route.path,
                query: {
                    ...this.$route.query,
                    tab: getActiveTabStatusLabel(this.activeTab),
                },
            });
        }
    },
    methods: {
        ...mapActions('searchPortal', [
            'updateActiveTab',
            'updateSOLatLngInput',
            'updateMobileInput',
            'getParkingRequests',
            'resetError',
            'getInterestedVO',
        ]),

        loadPortalDataSafely() {
            return this.loadPortalData().catch((error) => {
                reportError(error, { source: 'search_portal' });
            });
        },

        async loadPortalData() {
            if (
                !this.isAuthReady ||
                !this.isAgent ||
                this.hasLoadedPortalData
            ) {
                return;
            }

            this.hasLoadedPortalData = true;

            if (this.isAdmin) {
                await this.$store.dispatch('app/getAgents');
                await this.$store.dispatch('searchPortal/getAgents');
            }

            if (this.activeTab === 1 && this.SOLatLngInput) {
                await this.getInterestedVO(this.SOLatLngInput);
            } else {
                await this.getParkingRequests();
            }
        },

        alertError(msg) {
            this.$buefy.dialog.alert({
                title: 'Error',
                message: msg,
                type: 'is-danger',
                hasIcon: true,
                icon: 'alert-circle',
                ariaRole: 'alertdialog',
                ariaModal: true,
                // reload page on error
                // This will hamper interested VO section experience,
                // because interested VO does not change the URL and
                // reload the page will take to /search-portal
                onConfirm: this.handleConfirm,
            });
        },
        async searchRequestWithMobile(voMobile) {
            if (voMobile != '') {
                // Sanitize Mobile Number
                const sanitizeMobileNumber = sanitizeMobile(voMobile);
                if (!sanitizeMobileNumber) {
                    this.$buefy.dialog.alert({
                        title: 'Error',
                        message: 'Invalid Mobile Number',
                        type: 'is-danger',
                        hasIcon: true,
                        icon: 'alert-circle',
                        ariaRole: 'alertdialog',
                        ariaModal: true,
                    });
                } else {
                    // Update Search Text with voMobile
                    this.updateMobileInput(sanitizeMobileNumber);
                    this.$router.push({
                        path: this.$route.path,
                        query: {
                            tab: getActiveTabStatusLabel(this.activeTab),
                            mobile: sanitizeMobileNumber,
                        },
                    });
                }
            }
        },
        async searchRequestWithLatLng(latlng) {
            this.updateSOLatLngInput(latlng);
            this.$router.push({
                path: this.$route.path,
                query: {
                    latlng: latlng,
                    tab: getActiveTabStatusLabel(this.activeTab),
                },
            });
        },
        // Clear Mobile Input
        async onClearMobileInput() {
            if (this.$route.query.mobile) {
                this.updateMobileInput('');
                this.$router.push({
                    name: 'SearchPortal',
                    query: { tab: getActiveTabStatusLabel(this.activeTab) },
                });
            }
        },
        // Clear LatLng Input
        async onClearLatLngInput() {
            if (this.$route.query['latlng']) {
                this.updateSOLatLngInput('');
                this.$router.push({
                    name: 'SearchPortal',
                    query: { tab: getActiveTabStatusLabel(this.activeTab) },
                });
            }
        },
        async updateRequest(request) {
            try {
                this.isLoading = true;
                const response = await mayaClient.patch(
                    '/owner/request-comments',
                    request,
                );
                if (response.ErrorCode) {
                    this.$buefy.dialog.alert({
                        title: 'Error',
                        message: response.DisplayMsg,
                        type: 'is-danger',
                        hasIcon: true,
                        icon: 'alert-circle',
                        ariaRole: 'alertdialog',
                        ariaModal: true,
                        canCancel: false, // disables Esc + outside-click
                        onConfirm: () => window.location.reload(),
                        onCancel: () => window.location.reload(), // belt-and-suspenders
                    });
                } else {
                    this.$buefy.toast.open({
                        message: `Sucessfully updated!`,
                        type: 'is-success',
                        duration: 2000,
                    });
                }
            } catch (error) {
                console.error({ error });
                this.alertError('Something went wrong!');
            }
            this.isLoading = false;
        },
        toSrp(lat, lng) {
            const latlng = [lat, lng].toString();
            const routeData = this.$router.resolve({
                name: 'srp',
                query: {
                    latlng,
                },
            });
            window.open(routeData.href, '_blank');
        },
        handleConfirm() {
            // Make Mobile Input Empty
            if (this.searchMobile) {
                this.updateMobileInput('');
            }
            // Make LatLngInput to empty
            if (this.SOLatLngInput) {
                this.updateSOLatLngInput('');
            }
            // Reset Error
            this.resetError();
            // Push Back
            this.$router.push({
                name: 'SearchPortal',
                query: { tab: getActiveTabStatusLabel(this.activeTab) },
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.search-portal-root {
    background: #f5f5fb;
    padding: 16px;
}

@media (max-width: 900px) {
    .search-portal-root {
        padding: 4px;
    }
}

.tab-item {
    .request-search-control {
        display: flex;
        justify-content: center;
        gap: 10px;
    }
}
</style>
