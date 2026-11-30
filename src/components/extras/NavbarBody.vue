<template>
    <header class="main-nav">
        <!-- desktop version navbar -->
        <nav class="primary-nav">
            <div class="primary-nav-inner">
                <!-- company logo -->
                <div class="company-logo">
                    <router-link :to="{ name: 'Home' }">
                        <AtomImage
                            class="ps-icon"
                            src="/assets/pstopmini.png"
                            alt="parkspot icon"
                        />
                        <AtomImage
                            class="ps-text"
                            src="/assets/pstoptext.png"
                            alt="parkspot text"
                        />
                    </router-link>
                </div>
                <!-- nav-links -->
                <div class="menu-wrapper-left">
                    <ul class="menu-wrapper">
                        <li class="menu-item">
                            <span class="menu-title">Company</span>
                            <!-- menu dropdown -->
                            <div class="menu-item-dropdown">
                                <ul>
                                    <li>
                                        <router-link :to="{ name: 't-about' }">
                                            Go to About
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link :to="{ name: 'features' }">
                                            Features
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link :to="{ name: 'blog' }">
                                            Blogs
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link :to="{ name: 'Faq' }">
                                            FAQ
                                        </router-link>
                                    </li>
                                </ul>
                            </div>
                        </li>
                        <li v-if="isAgent" class="menu-item">
                            <span class="menu-title">CRM</span>
                            <!-- menu dropdown -->
                            <div class="menu-item-dropdown">
                                <ul>
                                    <li>
                                        <router-link
                                            :to="{ name: 'SearchPortal' }"
                                        >
                                            Search Portal
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link
                                            :to="{ name: 'booking-portal' }"
                                        >
                                            Bookings
                                        </router-link>
                                    </li>
                                    <li v-if="isAdmin">
                                        <router-link
                                            :to="{ name: 'pending-payments' }"
                                        >
                                            Pending Payments
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link
                                            :to="{ name: 'spotRequest' }"
                                        >
                                            Spot Requests
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link
                                            :to="{ name: 'spot-search' }"
                                        >
                                            Search Spot
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link
                                            :to="{ name: 'kyc-status' }"
                                        >
                                            KYC Status
                                        </router-link>
                                    </li>
                                </ul>
                            </div>
                        </li>
                        <li class="menu-item">
                            <router-link
                                class="menu-link"
                                :to="{ name: 'VOPortal' }"
                            >
                                Request Spot
                            </router-link>
                        </li>
                        <li class="menu-item">
                            <router-link
                                class="menu-link"
                                :to="{ name: 'SOPortal' }"
                            >
                                Register Spot
                            </router-link>
                        </li>
                    </ul>
                </div>
                <!-- mweb phone link -->
                <div class="mobile-phone-link">
                    <p>
                        <a :href="helplineRef">
                            <img 
                                src="@/assets/backup/img/whatsapp-icon.svg" width="20px"
                            />
                            <a href="https://wa.me/918789844160">
                                {{ helplineNumber }}
                            </a>
                        </a>
                    </p>
                </div>
                <div class="menu-wrapper-right">
                    <!-- phone link -->
                    <ul>
                        <li>
                            <p>
                                <a :href="helplineRef" >
                                    <img 
                                        src="@/assets/backup/img/whatsapp-icon.svg" width="18px" 
                                    />
                                    <a href="https://wa.me/918789844160">
                                        {{ helplineNumber }}
                                    </a>
                                </a>
                            </p>
                        </li>
                    </ul>
                    <!-- login buttons -->

                    <!-- Auth controls render as soon as the navbar mounts,
                         gated only on `user` (not on `isAuthReady`). A logged-in
                         visitor may briefly see "Log in" until Firebase restores
                         the session — an acceptable, self-correcting flash, and
                         far better than a navbar that hangs blank while Firebase
                         or Maya is slow. -->
                    <div v-if="!user" class="login-options">
                        <AtomButton class="login-btn" @click="logInBtn">
                            Log in
                        </AtomButton>
                        <!-- todo: add functionality for sign up -->
                        <!-- <AtomButton class="signup-btn" :outlined="true">
                            Sign up
                        </AtomButton> -->
                    </div>
                    <div v-if="user" class="login-options">
                        <div class="user-profile">
                            <div class="user-pic-wrapper">
                                <!-- data-nr-block: the photo's URL
                                     stays out of session replays. -->
                                <img
                                    class="user-pic"
                                    :src="user.photoURL"
                                    alt="profile image"
                                    data-nr-block
                                />
                            </div>
                            <!-- user profile dropdown -->
                            <div v-if="user" class="user-dropdown">
                                <ul>
                                    <li class="dropdown-list">
                                        <a @click="gotoProfile"> Profile </a>
                                    </li>
                                    <li class="dropdown-list">
                                        <a @click="gotoMybookings">
                                            My Bookings
                                        </a>
                                    </li>
                                    <li class="dropdown-list">
                                        <a @click="signout"> Sign Out</a>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
                <!-- hamburger for mobile view -->
                <div class="primary-nav-hamburger" @click="toggleMobileNav">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="26"
                        height="20"
                        viewBox="0 0 26 20"
                        fill="none"
                    >
                        <rect width="26" height="4" fill="#0C0B0B"></rect>
                        <rect y="8" width="26" height="4" fill="#0C0B0B"></rect>
                        <rect
                            y="16"
                            width="26"
                            height="4"
                            fill="#0C0B0B"
                        ></rect>
                    </svg>
                </div>
            </div>
        </nav>
        <!-- mobile version navbar -->
        <nav
            :class="[
                'primary-nav-mobile',
                showMobileNav ? 'primary-nav-mobile--open' : '',
            ]"
        >
            <div class="nav-wrapper">
                <div class="nav-container">
                    <div class="primary-nav-mobile-innner">
                        <div class="close-icon" @click="toggleMobileNav">
                            <b-icon icon="close"> </b-icon>
                        </div>
                        <!-- main slide -->
                        <div
                            :class="[
                                'menu-slide',
                                activeSlide === 0 ? 'active-slide' : '',
                            ]"
                        >
                            <div class="slide-header">
                                <div class="company-logo">
                                    <router-link :to="{ name: 'Home' }">
                                        <AtomImage
                                            class="ps-icon"
                                            src="/assets/pstopmini.png"
                                            alt="parkspot icon"
                                        />
                                        <AtomImage
                                            class="ps-text"
                                            src="/assets/pstoptext.png"
                                            alt="parkspot text"
                                        />
                                    </router-link>
                                </div>
                            </div>
                            <div class="scroll-section">
                                <ul class="scroll-items">
                                    <li
                                        v-if="user"
                                        class="scroll-item"
                                        @click="toggleSlide(1)"
                                    >
                                        <p><span>My Account</span></p>
                                        <b-icon icon="chevron-right"> </b-icon>
                                    </li>
                                    <li
                                        v-if="isAgent"
                                        class="scroll-item"
                                        @click="toggleSlide(3)"
                                    >
                                        <p><span>CRM</span></p>
                                        <b-icon icon="chevron-right"> </b-icon>
                                    </li>
                                    <li
                                        class="scroll-item"
                                        @click="toggleSlide(2)"
                                    >
                                        <p>
                                            <span>Company</span>
                                        </p>
                                        <b-icon icon="chevron-right"> </b-icon>
                                    </li>
                                    <li class="scroll-item">
                                        <p>
                                            <router-link
                                                class="menu-link"
                                                :to="{ name: 'VOPortal' }"
                                            >
                                                Request Spot
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p>
                                            <router-link
                                                class="menu-link"
                                                :to="{ name: 'SOPortal' }"
                                            >
                                                Register Spot
                                            </router-link>
                                        </p>
                                    </li>
                                </ul>
                                <div v-if="!user">
                                    <AtomButton
                                        class="menu-mobile-btn"
                                        @click="logInBtn"
                                    >
                                        Log in
                                    </AtomButton>
                                    <!-- todo: add functionality for sign up -->
                                    <!-- <AtomButton class="menu-mobile-btn">
                                        Sign up
                                    </AtomButton> -->
                                </div>
                            </div>
                        </div>
                        <!-- my account slide -->
                        <div
                            :class="[
                                'menu-slide',
                                activeSlide === 1 ? 'active-slide' : '',
                            ]"
                        >
                            <div class="slide-header">
                                <i
                                    class="back-button"
                                    @click="backToMainScroll"
                                >
                                    <b-icon icon="arrow-left"> </b-icon>
                                </i>
                                <p class="slide-header-title">My Account</p>
                            </div>
                            <div class="scroll-section">
                                <ul class="scroll-items">
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                class="nav-link"
                                                :to="{ name: 'editProfile' }"
                                            >
                                                Profile
                                            </router-link>
                                        </p>
                                    </li>

                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <a @click="gotoMybookings">
                                                My Bookings
                                            </a>
                                        </p>
                                    </li>

                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <a @click="signout"> Sign Out </a>
                                        </p>
                                    </li>
                                </ul>
                                <div v-if="!user">
                                    <AtomButton
                                        class="menu-mobile-btn"
                                        @click="logInBtn"
                                    >
                                        Log in
                                    </AtomButton>
                                    <!-- todo: add functionality for sign up -->
                                    <!-- <AtomButton class="menu-mobile-btn">
                                        Sign up
                                    </AtomButton> -->
                                </div>
                            </div>
                        </div>
                        <!-- company slide -->
                        <div
                            :class="[
                                'menu-slide',
                                activeSlide === 2 ? 'active-slide' : '',
                            ]"
                        >
                            <div class="slide-header">
                                <i
                                    class="back-button"
                                    @click="backToMainScroll"
                                >
                                    <b-icon icon="arrow-left"> </b-icon>
                                </i>
                                <p class="slide-header-title">Company</p>
                            </div>
                            <div class="scroll-section">
                                <ul class="scroll-items">
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                class="nav-link"
                                                :to="{ name: 't-about' }"
                                            >
                                                Go to About
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                class="nav-link"
                                                :to="{ name: 'features' }"
                                            >
                                                Features
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                class="nav-link"
                                                :to="{ name: 'blog' }"
                                            >
                                                Blogs
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                class="nav-link"
                                                :to="{ name: 'Faq' }"
                                            >
                                                FAQ
                                            </router-link>
                                        </p>
                                    </li>
                                </ul>
                            </div>
                        </div>
                        <!-- agent slide -->
                        <div
                            :class="[
                                'menu-slide',
                                activeSlide === 3 ? 'active-slide' : '',
                            ]"
                        >
                            <div class="slide-header">
                                <i
                                    class="back-button"
                                    @click="backToMainScroll"
                                >
                                    <b-icon icon="arrow-left"> </b-icon>
                                </i>
                                <p class="slide-header-title">CRM</p>
                            </div>
                            <div class="scroll-section">
                                <ul class="scroll-items">
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{ name: 'SearchPortal' }"
                                            >
                                                Search Portal
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{ name: 'booking-portal' }"
                                            >
                                                Bookings
                                            </router-link>
                                        </p>
                                    </li>
                                    <li v-if="isAdmin" class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{
                                                    name: 'pending-payments',
                                                }"
                                            >
                                                Pending Payments
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{ name: 'spotRequest' }"
                                            >
                                                Spot Requests
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{ name: 'spot-search' }"
                                            >
                                                Search Spot
                                            </router-link>
                                        </p>
                                    </li>
                                    <li class="scroll-item">
                                        <p @click="toggleMobileNav">
                                            <router-link
                                                :to="{ name: 'kyc-status' }"
                                            >
                                                KYC Status
                                            </router-link>
                                        </p>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </nav>
        <div class="primary-nav-mobile-backdrop"></div>
    </header>
</template>

<script>
import AtomButton from '../atoms/AtomButton.vue';
import { mapState, mapMutations, mapActions } from 'vuex';
import AtomImage from '@/components/atoms/AtomImage.vue';
import { logger } from '@/utils/logger';

export default {
    name: 'NavbarBody',
    components: {
        AtomButton,
        AtomImage,
    },
    data() {
        return {
            showMobileNav: false,
            activeSlide: 0,
        };
    },
    computed: {
        ...mapState('user', {
            user: (state) => state.user,
            isAgent: (state) => state.isAgent,
            isAdmin: (state) => state.isAdmin,
        }),
        ...mapState('config', ['helplineNumber', 'helplineRef']),
    },
    methods: {
        ...mapMutations('user', {
            updateLoginModal: 'update-login-modal',
        }),
        ...mapActions('user', ['logOut']),

        logInBtn() {
            this.updateLoginModal(true);
        },

        // Await the logout so navigation reflects the real result and a
        // failed sign-out surfaces instead of becoming an unhandled rejection.
        // Profile/session cleanup is owned by the `onAuthStateChanged`
        // listener, so we don't duplicate it here.
        async signout() {
            try {
                await this.logOut();
            } catch (err) {
                logger.error(err, { context: 'NavbarBody signout' });
            } finally {
                this.$router.push({ name: 'Home' });
            }
        },

        gotoProfile() {
            this.$router.push({ name: 'editProfile' });
        },
        gotoMybookings() {
            this.$router.push({ name: 'my-bookings' });
        },

        toggleMobileNav() {
            this.showMobileNav = !this.showMobileNav;
        },

        toggleSlide(slideNo) {
            this.activeSlide = slideNo;
        },

        backToMainScroll() {
            this.activeSlide = 0; // making main slide active
        },
    },
};
</script> 

<style lang="scss" src="./navbar.scss">
.mobile-phone-link {
    margin-inline-end: 8px;
}
// .ps-icon {
//     width: 36px;
//     height: 36px;

//     @media only screen and (max-width: 1024px) {
//         width: 30px;
//         height: 30px;
//     }
// }

// .ps-text {
//     width: auto;
//     height: 36px;

//     @media only screen and (max-width: 1024px) {
//         width: auto;
//         height: 30px;
//     }

//     @media only screen and (max-width: 680px) {
//         display: none;
//     }
// }
</style>
