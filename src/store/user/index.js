import { mayaClient } from '@/services/api';
import { auth } from '../../firebase';
import store from '../../store';
import { UserType } from '@/constant/enums';
import {
    AuthErrorCodes,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged,
} from 'firebase/auth';
import { identify, setUserProperty } from '@/lib/analytics';
import { formatRemarkWithUtm } from '@/lib/analytics/attribution';
import { logger } from '@/utils/logger';
import {
    getStoredValue,
    removeStoredValue,
    setStoredValue,
} from '@/utils/storage';
import { clearUser, reportError, setUser } from '@/telemetry';
import { withTimeout } from '@/utils/with-timeout';

// Bound for `getIdToken()`, which touches the network on refresh and would
// otherwise be able to block auth bootstrap indefinitely.
const ID_TOKEN_TIMEOUT_MS = 5000;

// `/auth/update-fields` strictly binds these fields; sending the whole
// userProfile (which also carries Type/KYCStatus/etc.) returns 400 Bad Request.
const EDITABLE_PROFILE_FIELDS = [
    'FullName',
    'EmailID',
    'Mobile',
    'AlternateMobile',
    'VehicleNumber',
    'City',
    'RegLatitude',
    'RegLongitude',
];
const buildProfileUpdatePayload = (profile) =>
    EDITABLE_PROFILE_FIELDS.reduce((payload, field) => {
        const value = profile?.[field];
        if (value !== undefined && value !== null) {
            payload[field] = value;
        }
        return payload;
    }, {});

const PS_AUTH_KEY = 'PSAuthKey';
const USER_PROFILE_STORAGE_KEY = 'UserProfile';
const PROFILE_CACHE_PREFIX = 'profile:';
const PROFILE_CACHE_VERSION = 1;
const PROFILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// The visitor closed the Google popup, or opened a second one: not
// failures, so they aren't reported.
const SIGN_IN_CANCELLED = [
    AuthErrorCodes.POPUP_CLOSED_BY_USER,
    AuthErrorCodes.EXPIRED_POPUP_REQUEST,
];
const getPsAuthKey = () => {
    const key = getStoredValue(PS_AUTH_KEY);
    if (
        !key ||
        !key.trim() ||
        key.trim().toLowerCase() === 'undefined' ||
        key.trim().toLowerCase() === 'null'
    ) {
        logger.warn(
            '[PSAuthKey Error] Receiver check: PSAuthKey is empty or invalid in localStorage',
        );
    }
    return key;
};

const hasValidPsAuthKey = () => {
    const key = getPsAuthKey();
    const isValid = Boolean(
        key &&
            key.trim() &&
            key.trim().toLowerCase() !== 'undefined' &&
            key.trim().toLowerCase() !== 'null',
    );
    if (!isValid) {
        logger.warn(
            '[PSAuthKey Error] Receiver validation failed: PSAuthKey is empty/invalid',
        );
    }
    return isValid;
};

const normalizeCacheIdentity = (value) =>
    String(value || '')
        .trim()
        .toLowerCase();

const resolveUserIdentity = (user = {}) =>
    normalizeCacheIdentity(
        user?.uid || user?.UserName || user?.EmailID || user?.email,
    );

const getProfileCacheKey = (userId) => {
    const identity = normalizeCacheIdentity(userId);
    return identity ? `${PROFILE_CACHE_PREFIX}${identity}` : '';
};

const clearProfileCache = (userId) => {
    const cacheKey = getProfileCacheKey(userId);
    if (!cacheKey) {
        return;
    }
    removeStoredValue(cacheKey);
};

const readProfileCache = (userId) => {
    const cacheKey = getProfileCacheKey(userId);
    if (!cacheKey) {
        return null;
    }

    const rawCache = getStoredValue(cacheKey);
    if (!rawCache) {
        return null;
    }

    try {
        const parsedCache = JSON.parse(rawCache);
        const cacheVersion = Number(parsedCache?.version || 0);
        const savedAt = Number(parsedCache?.savedAt || 0);

        if (
            cacheVersion !== PROFILE_CACHE_VERSION ||
            !Number.isFinite(savedAt) ||
            Date.now() - savedAt > PROFILE_CACHE_TTL_MS ||
            !parsedCache?.data ||
            typeof parsedCache.data !== 'object'
        ) {
            clearProfileCache(userId);
            return null;
        }

        return parsedCache.data;
    } catch {
        clearProfileCache(userId);
        return null;
    }
};

const writeProfileCache = (userId, userProfile) => {
    const cacheKey = getProfileCacheKey(userId);
    if (!cacheKey || !userProfile || typeof userProfile !== 'object') {
        return;
    }

    const payload = {
        version: PROFILE_CACHE_VERSION,
        savedAt: Date.now(),
        data: userProfile,
    };

    try {
        setStoredValue(cacheKey, JSON.stringify(payload));
    } catch {
        clearProfileCache(userId);
    }
};

const resolveProfileCacheUserId = (
    primaryUser,
    fallbackUser = auth.currentUser,
) => resolveUserIdentity(primaryUser) || resolveUserIdentity(fallbackUser);

// True when the signed-in user changed while a Maya call was in flight
// (sign-out, or a different account signed in). The response belongs to the
// previous user and must not be written into the current session.
//
// Deliberately uses `resolveUserIdentity` on the state rather than
// `resolveProfileCacheUserId`. The latter falls back to `auth.currentUser`,
// which is wrong here: Firebase can still report the previous user for a
// moment after `state.user` is cleared, and that fallback would make a
// signed-out session look unchanged — so the late profile would be written
// into it. The request identity is captured from the same source it is
// compared against, so a null user compares as null and counts as changed.
const isStaleIdentity = (requestIdentity, state) =>
    Boolean(requestIdentity) &&
    resolveUserIdentity(state?.user) !== requestIdentity;

const state = () => ({
    user: null,
    userProfile: {
        FullName: '',
        EmailID: '',
        Mobile: '',
        Type: 'VO',
    },
    isAdmin: false,
    isAgent: false,
    isAuthReady: false,
    // Whether we know this user's role yet. `isAdmin` alone cannot express
    // "asked Maya, answer is no" vs "never asked", and the pending-payments
    // route guard must be able to tell those apart — see `update-auth-progress`.
    isRoleResolved: false,
    loginModal: false,
    contactForm: {},
    kycForm: {},
    additionalInfo: {},
    login: {},
    locationDetails: {},
    preference: {},
    authError: null,
});

const getters = {};

const mutations = {
    'update-user'(state, user) {
        const previousUid = state.user?.uid ?? null;
        const nextUid = user?.uid ?? null;

        // A DIFFERENT identity arrives with no role of its own, so the previous
        // user's admin/agent answer must be dropped here — in the same mutation
        // that installs the new user. Doing it later (once the token resolves)
        // leaves a window where `user` is the new person but `isAdmin` and
        // `isRoleResolved` still describe the old one, and a route guard would
        // admit them on the previous user's role.
        //
        // Keyed on the uid so Firebase's repeated fires for the SAME user (e.g.
        // on token refresh) do not needlessly reopen the unresolved-role window.
        if (previousUid !== nextUid) {
            state.isRoleResolved = false;
            state.isAdmin = false;
            state.isAgent = false;
        }

        state.user = user;
        if (!user) {
            removeStoredValue(PS_AUTH_KEY);
            removeStoredValue(USER_PROFILE_STORAGE_KEY);
            state.isAdmin = false;
            state.isAgent = false;
            state.isRoleResolved = false;
        }
    },

    'update-user-profile'(state, userProfile) {
        userProfile['UserName'] = '';
        state.userProfile = userProfile;
        if (
            userProfile &&
            !Object.prototype.hasOwnProperty.call(userProfile, 'ErrorCode')
        ) {
            setStoredValue(
                USER_PROFILE_STORAGE_KEY,
                JSON.stringify(userProfile),
            );
        }
    },

    'update-login-modal'(state, loginModal) {
        state.loginModal = loginModal;
    },

    /**
     * Single writer for BOTH readiness flags.
     *
     * `isAuthReady` and `isRoleResolved` are a lifecycle, not two
     * independent booleans: a resolved role implies auth is ready. Keeping
     * them in one mutation makes it impossible for a caller to advance one
     * without the other, and the implication is asserted here rather than
     * trusted to call order in `handleAuthStateChanged`.
     *
     * The `authReady || roleResolved` is deliberate — it NORMALISES a
     * nonsensical `{ authReady: false, roleResolved: true }` into a valid
     * state instead of letting the two flags contradict each other.
     */
    'update-auth-progress'(state, { authReady, roleResolved } = {}) {
        // Coerced so a partial commit (`{ authReady: true }`) still leaves a
        // real boolean behind rather than `undefined`.
        state.isAuthReady = Boolean(authReady || roleResolved);
        state.isRoleResolved = Boolean(roleResolved);
    },

    'update-contact'(state, data = {}) {
        state.contactForm = data;
    },

    'update-kyc'(state, data = {}) {
        state.kycForm = data;
    },

    'update-additional-info'(state, data = {}) {
        state.additionalInfo = data;
    },

    'update-login'(state, loginData = {}) {
        state.login = { ...loginData };
    },
    'update-location-details'(state, data = {}) {
        state.locationDetails = data;
    },

    'update-preference'(state, data = {}) {
        state.preference = data;
    },
    'set-user-type'(state, userType) {
        state.isAdmin = userType == UserType.Admin;
        state.isAgent = userType == UserType.Agent || state.isAdmin;
    },
    'update-images'(state, images = {}) {
        state.contactForm.images = images;
    },
    'reset-user-profile'(state) {
        state.userProfile = {
            FullName: '',
            EmailID: '',
            Mobile: '',
            Type: 'VO',
        };
    },
    'set-auth-error'(state, error) {
        state.authError = error;
    },
};

const actions = {
    async loginWithGoogle({ commit, dispatch }) {
        const gProvider = new GoogleAuthProvider();

        // Resolves rather than rethrows. A Google sign-in failure is an
        // expected outcome of an unauthenticated action, not an exception: the
        // caller (OrganismLogin) is the only thing that can render the right
        // message for it. Swallowing it here means every caller previously had
        // to invent its own error handling, and the one that did not simply
        // left the user staring at an inert button.
        try {
            const res = await signInWithPopup(auth, gProvider);
            const user = res.user;
            const token = await withTimeout(
                user.getIdToken(),
                ID_TOKEN_TIMEOUT_MS,
            );
            if (!token || !token.trim()) {
                logger.error(
                    new Error(
                        '[PSAuthKey Error] Google Sign-In succeeded but received empty PSAuthKey',
                    ),
                    { source: 'google_sign_in' },
                );
                return { ok: false, code: null };
            }
            setStoredValue(PS_AUTH_KEY, token);
            commit('update-user', user);
            commit('update-login-modal', false);
            await dispatch('authenticateWithMaya');
            return { ok: true };
        } catch (error) {
            if (!SIGN_IN_CANCELLED.includes(error?.code)) {
                logger.error(error, { source: 'google_sign_in' });
            }
            return { ok: false, code: error?.code || null };
        }
    },

    async logOut({ commit, dispatch, state }) {
        const cacheUserId = resolveProfileCacheUserId(state?.user);
        try {
            await signOut(auth);
            clearProfileCache(cacheUserId);
            await dispatch('app/clearAgents', null, { root: true });
            commit('update-user', null);
            commit('reset-user-profile');
        } catch (err) {
            // todo write proper exception case
            throw new Error(err?.message || 'Something went wrong');
        }
    },

    async register({ commit, state }) {
        // prettier-ignore
        const req = {
            UserName: 'dummy_' + state.contactForm.fullname + '_' + Date.now(),
            Password: 'dummy@123',
            FullName: state.contactForm.fullname,
            City: state.locationDetails.locDetails.locName,
            EmailID: state.contactForm.email,
        };

        const loginReq = {
            Username: req.UserName,
            Password: req.Password,
        };

        commit('update-login', loginReq);
        await mayaClient.post('/auth/register', req);
    },

    async login({ state }) {
        await mayaClient.post('/auth/login', state.login);
    },

    async kyc({ state }) {
        // prettier-ignore
        const req = {
            ContactNo: state.contactForm.cno,
            UserName: state.login.Username,
            Owner: state.kycForm.owner,
            OwnerName: 'none',
            OwnerContactNo: 'none',
            Relationship: 'none',
            OwnershipDocument: state.kycForm.documentData,
            IdentityDocument: state.kycForm.documentData,
            OwnershipDocumentImage: state.kycForm.imgData,
            IdentityDocumentImage: state.kycForm.imgData,
        };

        await mayaClient.patch('/kyc', req);
    },

    async contact({ state }) {
        const convertedAmenities = state.additionalInfo.amenities
            ? state.additionalInfo.amenities.toString()
            : '';

        // prettier-ignore
        const req = {
            User: {
                UserName: state.login.Username ? state.login.Username : state.contactForm.fullname, //  only for logged in user
                FullName: state.contactForm.fullname,
                City: state.locationDetails.locDetails ? state.locationDetails.locDetails.locName : '',
                EmailID: state.contactForm.email,
                Mobile: state.contactForm.cno,
            },
            Comments: formatRemarkWithUtm('Spot Registered'),
            RentDetails: {
                VehicleType: '',
                Rate: state.additionalInfo.rent ? state.additionalInfo.rent : '',
                MinBookingDuration: state.additionalInfo.minDur ? state.additionalInfo.minDur : '',
                Availability: '',
                SpecialService: convertedAmenities, //  None/Camera/Security
                TnC: 'I Agree',
                Address: state.locationDetails.locDetails ? state.locationDetails.locDetails.locName : state.contactForm.addr,

            },
        };

        await mayaClient.post('/contact', req);
    },

    async onlyContact({ state }) {
        const comments =
            'From the Home Page ----->' +
            state.contactForm.msg +
            ' Car Model: ' +
            state.contactForm.carModel;
        // prettier-ignore
        const req = {
            User: {
                FullName: state.contactForm.fullname,
                EmailID: state.contactForm.email,
                Mobile: state.contactForm.cno,
            },
            Comments: formatRemarkWithUtm(comments),
            CarModel: state.contactForm.carModel ? state.contactForm.carModel : '',
        };

        await mayaClient.post('/contact', req);
    },

    async registerSpot({ state }) {
        const userRemark =
            state.contactForm.remark || state.contactForm.Remark || '';
        const remarkWithUtm = formatRemarkWithUtm(userRemark);
        const req = {
            FullName: state.contactForm.fullname,
            ApartmentName: state.contactForm.ApartmentName,
            MonthlyRent: state.contactForm.expectedRent,
            Mobile: state.contactForm.cno,
            Address: state.contactForm.address,
            ParkingSize: state.contactForm.parkingSize, // "Hatchback","Compact SUV", "SUV"
            ServicesAvailable: state.contactForm.facilities, // "CCTV", "Security Gaurd", "Covered", "24Hrs Access", "Parking Stickers"
            BookingDuration: '', // "Monthly", "Weekly", "Daily"
            Comments: remarkWithUtm,
            Remark: remarkWithUtm,
            MapLink: state.contactForm.mapLink,
            SpotImages: state.contactForm.images,
            SiteType: state.contactForm.siteType,
            City: state.contactForm.city,
        };

        await mayaClient.post('/owner/spot-request', req);
    },

    async requestSpot({ state }) {
        const userRemark =
            state.contactForm.remark ||
            state.contactForm.Remark ||
            state.preference.remark ||
            '';
        const remarkWithUtm = formatRemarkWithUtm(userRemark);

        // prettier-ignore
        const req = {
            Name: state.contactForm.fullname,
            Mobile: state.contactForm.cno,
            EmailID: state.contactForm.email,
            CarModel: state.preference.carModel,
            Duration: state.preference.minDur,
            // Country     : state.locationDetails.locDetails.country,
            // State       : state.locationDetails.locDetails.state,
            // City        : state.locationDetails.locDetails.city,
            // Latitude    : state.locationDetails.lnglat.lat,
            // Longitude   : state.locationDetails.lnglat.lng,
            // Landmark    : state.locationDetails.locDetails.city.country,
            Comments: remarkWithUtm,
            Remark: remarkWithUtm,
        };

        await mayaClient.post('/owner/parking-request', req);
    },

    // Resolves `true` when it set the user's role, `false` otherwise.
    async authenticateWithMaya({ commit, state }) {
        if (!hasValidPsAuthKey()) {
            commit('set-auth-error', {
                source: 'authenticateWithMaya',
                message: 'Missing PS auth key',
            });
            return false;
        }

        commit('set-auth-error', null);

        const requestIdentity = resolveProfileCacheUserId(state?.user);

        try {
            const res = await mayaClient.get('/auth/authenticate');

            if (isStaleIdentity(requestIdentity, state)) {
                return false;
            }
            if (res?.UserType) {
                commit('set-user-type', res.UserType);
                return true;
            }
            return false;
        } catch (err) {
            // todo write proper exception case
            throw new Error(err?.message || 'Something went wrong');
        }
    },

    async updateUserInfo({ commit, state }) {
        try {
            await mayaClient.post(
                '/auth/update-fields',
                buildProfileUpdatePayload(state.userProfile),
            );
        } catch (err) {
            const data = err?.response?.data;
            const errorMessage =
                data?.DisplayMsg ||
                data?.message ||
                data?.Message ||
                data?.error ||
                data?.Error ||
                (typeof data === 'string' ? data : '') ||
                err?.message ||
                'Something went wrong';

            throw new Error(errorMessage);
        }
    },

    updateImages({ commit }, images) {
        commit('update-images', images);
    },

    // Resolves `true` when it set the user's role, `false` otherwise.
    async getUserProfile({ commit, dispatch, state }) {
        if (!hasValidPsAuthKey()) {
            commit('set-auth-error', {
                source: 'getUserProfile',
                message: 'Missing PS auth key',
            });
            return false;
        }

        commit('set-auth-error', null);

        const cacheUserId = resolveProfileCacheUserId(state?.user);
        const cachedProfile = readProfileCache(cacheUserId);

        if (cachedProfile?.Type) {
            commit('update-user-profile', cachedProfile);
            commit('set-user-type', cachedProfile.Type);
            return true;
        }

        try {
            const userProfile = await mayaClient.get('/auth/user');

            if (isStaleIdentity(cacheUserId, state)) {
                return false;
            }

            commit('update-user-profile', userProfile);

            if (userProfile?.Type) {
                writeProfileCache(cacheUserId, userProfile);
                commit('set-user-type', userProfile.Type);
                return true;
            }
            return await dispatch('authenticateWithMaya');
        } catch {
            // fallback if profile API fails
            return await dispatch('authenticateWithMaya');
        }
    },
};

// Loads the signed-in user's profile and analytics identity. Runs in the
// BACKGROUND (see `handleAuthStateChanged`) so a slow or hung Maya call can
// never gate the navbar. Kept as a separate function so the awaited chain is
// easy to reason about and to test.
//
// `/auth/user/agents` is deliberately NOT fetched here: it is an internal CRM
// endpoint that 401/403s for regular customers, which surfaced as a "session
// expired" alert right after a successful login. The search/booking portals
// fetch agents on their own mount.
async function bootstrapUserData(user) {
    // Logout is clickable while this runs. Once a different user (or nobody)
    // is signed in, this bootstrap's results are stale and must be dropped.
    const isCurrentUser = () => store.state?.user?.user?.uid === user.uid;

    try {
        const isRoleKnown = await store.dispatch('user/getUserProfile');

        if (!isCurrentUser()) {
            return;
        }
        if (!isRoleKnown) {
            // The guard below still settles, so pending-payments fails closed
            // right away. Record why, so a "bounced admin" is diagnosable.
            logger.warn('[Auth] Could not resolve user role');
            store.commit('user/set-auth-error', {
                source: 'bootstrapUserData',
                message: 'Could not resolve user role',
            });
        }

        // GA4 user identity. `user.uid` is Firebase's internal ID (not
        // PII); role comes from the resolved profile. `city` is
        // intentionally omitted — the app has no reliable home-city
        // source (locName is a searched location, not the user's city).
        const currentUser = store.state?.user;
        const userRole = currentUser?.isAdmin
            ? 'admin'
            : currentUser?.isAgent
              ? 'agent'
              : currentUser?.userProfile?.Type || 'unknown';
        identify(user.uid, {
            is_authenticated: true,
            user_role: userRole,
        });
        setUser(user.uid, { role: userRole });
    } finally {
        // In a `finally` so a throwing `identify()` cannot strand the
        // `pending-payments` route guard waiting on role resolution (see
        // `waitForRoleResolved`). Reaching here means the role lookup was
        // attempted, not that it succeeded: a failed lookup leaves `isAdmin`
        // false, so the guard fails closed immediately instead of burning its
        // full timeout. Skipped for a stale bootstrap, whose answer is about
        // the previous user.
        if (isCurrentUser()) {
            store.commit('user/update-auth-progress', {
                authReady: true,
                roleResolved: true,
            });
        }
    }
}

// Firebase auth-state handler. Exported (not just registered) so it can be
// unit-tested directly instead of through a module-level subscription.
//
// Key resilience property: the navbar only needs to know WHETHER a user is
// signed in, not whether their profile has finished loading. So once we have
// a valid token we flip `isAuthReady` immediately and hydrate the profile in
// the background. Previously the flag flipped only after `getUserProfile` had
// completed, so a slow/hung Maya call kept the profile picture and CRM menu
// from ever appearing — the reported "stuck" symptom.
//
// `isRoleResolved` is the second half of that split: `isAuthReady` alone says
// nothing about whether `isAdmin` can be trusted yet, so route guards that gate
// on role wait for this one instead. Both are written only through
// `update-auth-progress`, which is why they cannot drift apart.
export async function handleAuthStateChanged(user) {
    // Firebase does not attach a `.catch` to this callback, so any
    // throw here becomes an unhandled rejection. Guard the whole body
    // (not just the Maya calls) so a stale `store` binding — e.g. under
    // module teardown in tests — can't escape as one.
    try {
        const previousUser = store?.state?.user?.user;
        const previousCacheUserId = resolveUserIdentity(previousUser);

        store.commit('user/update-user', user);

        if (!user) {
            store.commit('user/set-auth-error', null);
            clearProfileCache(previousCacheUserId);
            removeStoredValue(PS_AUTH_KEY);
            // Clear the GA4 user-scoped identity on sign-out. No user_id and
            // no PII — just flips the authenticated flag off.
            setUserProperty('is_authenticated', false);
            clearUser();
            // Signed out: auth has settled, and there is definitively no role
            // for this session — the guard must not sit waiting on one.
            store.commit('user/update-auth-progress', {
                authReady: true,
                roleResolved: false,
            });
            return;
        }

        let token = '';
        try {
            // Bounded so a stalled token refresh cannot hang bootstrap forever.
            token = await withTimeout(user.getIdToken(), ID_TOKEN_TIMEOUT_MS);
        } catch {
            token = '';
        }

        if (!token || !token.trim()) {
            logger.warn(
                '[PSAuthKey Error] Firebase Auth state changed but received empty PSAuthKey',
            );
            store.commit('user/set-auth-error', {
                source: 'onAuthStateChanged',
                message: 'Received empty PSAuthKey from Firebase',
            });
            store.commit('user/update-auth-progress', {
                authReady: true,
                roleResolved: false,
            });
            return;
        }

        setStoredValue(PS_AUTH_KEY, token);

        // Unblock the UI now; hydrate the rest in the background. The role is
        // still unresolved at this point, which is why `bootstrapUserData`
        // commits `roleResolved: true` when it settles.
        store.commit('user/update-auth-progress', {
            authReady: true,
            roleResolved: false,
        });

        bootstrapUserData(user).catch((error) => {
            reportError(error, { source: 'auth_bootstrap' });
            store.commit('user/set-auth-error', {
                source: 'onAuthStateChanged',
                message: 'Failed to load user bootstrap data',
            });
        });
    } catch (err) {
        console.error('onAuthStateChanged listener failed', err);
        reportError(err, { source: 'auth_listener' });
    }
}

// Firebase Auth's `onAuthStateChanged` + `localStorage` are browser-only.
// Under SSR (vite-ssg) we must not run any of this — both because `auth` is
// a stub on the server (see `src/firebase.js`) and because mutating a
// module-level subscription would leak state across renders.
if (typeof window !== 'undefined') {
    onAuthStateChanged(auth, handleAuthStateChanged);
}

export default {
    namespaced: true,
    state,
    getters,
    mutations,
    actions,
};
