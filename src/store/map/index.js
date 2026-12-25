import { mapBoxClient, mayaClient } from '@/services/api';
import { reportError } from '@/telemetry';
import { getStoredValue, setStoredValue } from '@/utils/storage';
import _ from 'lodash';

const invalidFilterError = new Error('Invalid filter data');
const recentSearchError = new Error('Invalid recent search cache');
let pendingGeocode = null;

const state = {
    locations: [],
    selectedLocation: {
        city: '',
        state: '',
        country: '',
        locName: '',
    },
    mapConfig: {
        container: 'map',
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [77.5946, 12.9716], //  default bengaluru lat, lng.
        zoom: 11,
    },
    center: null,
    totalPages: 1, // default page number
    srpResults: [],
    paginateSrpResults: [],
    recentSearch: [],
    recentID: 0,
    filteredSpots: [],
    userCurrentLocation: [77.5946, 12.9716], //  default bengaluru lat, lng.
    // Filters array contains objects with:
    // - name: Filter type (e.g., 'Rent')
    // - minValue: Minimum range value (inclusive)
    // - maxValue: Maximum range value (inclusive)
    filters: [],
    selectedSort: {
        name: 'Recommended',
        order: '',
    },
};

const getters = {
    getMapConfig(state) {
        return state.mapConfig;
    },

    getLocationName(state) {
        return state.locations;
    },

    getNewMapCenter(state) {
        return state.center;
    },

    getLocDetails(state) {
        return {
            locDetails: state.selectedLocation,
            lnglat: state.center,
        };
    },

    getSrpResults(state) {
        return state.srpResults;
    },

    getPaginateSrpResults(state) {
        return state.paginateSrpResults;
    },

    getTotalPages() {
        return state.totalPages;
    },

    getUserLocation() {
        return state.userCurrentLocation;
    },
};

const mutations = {
    'update-location'(state, locations) {
        state.locations = [...state.recentSearch, ...locations];
    },

    'update-selected-location'(state, location) {
        state.selectedLocation.locName = location.place_name;

        const recentSearchObj = {
            fromLS: true,
            ...location,
        };

        const recentSearches = [...state.recentSearch];

        const uniqueRecentSearches = recentSearches.filter((recentSearch) => {
            if (recentSearch.id === recentSearchObj.id) {
                return false;
            }
            return true;
        });

        // performing LIFO in size of 3.
        if (uniqueRecentSearches.length >= 3) {
            uniqueRecentSearches.pop();
            uniqueRecentSearches.unshift(recentSearchObj);
        } else {
            uniqueRecentSearches.unshift(recentSearchObj);
        }

        state.recentSearch = [...uniqueRecentSearches];
        // JSON used to store array as string in LS
        setStoredValue('recent', JSON.stringify(state.recentSearch));
    },

    'update-selected-city'(state, city) {
        state.selectedLocation.city = city?.text || '';
    },

    // region is same as state like jharkhand, karnataka etc.
    'update-selected-state'(state, region) {
        state.selectedLocation.state = region?.text || '';
    },

    'update-selected-country'(state, country) {
        state.selectedLocation.country = country?.text || '';
    },

    'update-map-config'(state, center) {
        if (Array.isArray(center) && center.length === 2) {
            state.mapConfig.center = center;
            state.center = center;
        } else if (center?.lng != null && center?.lat != null) {
            state.mapConfig.center = [center.lng, center.lat];
            state.center = [center.lng, center.lat];
        } else {
            // invalid center, ignore update
            return;
        }
    },

    'update-total-pages'(state, data) {
        state.totalPages = data;
    },

    'update-srp-results'(state, srpResults) {
        state.srpResults = srpResults;
    },

    'update-map-center'(state, data) {
        state.center = data;
    },

    'update-paginated-srp-data'(state, currPageNum) {
        state.paginateSrpResults = [];

        // loop to get list of srp result in current page
        for (
            let i = (currPageNum - 1) * 3;
            i < currPageNum * 3 && i < state.srpResults.length;
            i++
        ) {
            state.paginateSrpResults.push(state.srpResults[i]);
        }
    },

    'update-filtered-srp-results'(state, srpResults) {
        state.filteredSpots = srpResults;
    },

    'update-user-location'(state, center) {
        if (Array.isArray(center)) {
            state.userCurrentLocation = {
                lng: center[0],
                lat: center[1],
            };
        } else if (center?.lng != null && center?.lat != null) {
            state.userCurrentLocation = center;
        }
    },

    'update-map-zoom'(state, value) {
        state.mapConfig.zoom = value;
    },

    'update-filter-array'(state, filter) {
        const existingFilterIndex = state.filters.findIndex(
            (existingFilter) => existingFilter.name === filter.name,
        );

        if (existingFilterIndex === -1) {
            state.filters.push(filter);
        } else {
            state.filters.splice(existingFilterIndex, 1, filter);
        }
    },
    'update-sort'(state, { name, order }) {
        (state.selectedSort.name = name), (state.selectedSort.order = order);
    },
};

const actions = {
    async searchLocation({ commit }, query) {
        const searchQuery = typeof query === 'string' ? query.trim() : '';
        // Cancel the superseded geocode before starting another one. Typing
        // triggers debounced calls back-to-back; without cancellation, older
        // slow requests keep running to their 8s timeout and clobber newer
        // results on arrival.
        pendingGeocode?.abort();
        pendingGeocode = null;
        if (!searchQuery) {
            commit('update-location', []);
            return;
        }
        const controller =
            typeof AbortController === 'function'
                ? new AbortController()
                : null;
        pendingGeocode = controller;
        const token =
            'pk.eyJ1IjoicGFya3Nwb3QiLCJhIjoiY2xzbTIzdTllMGIzajJqb3owbXY3bjVqYyJ9.elvf98anNZZj4h-x5Rd0mg'; // parkspotofficial@gmail.com
        const url = `/geocoding/v5/mapbox.places/${encodeURIComponent(searchQuery)}.json?access_token=${token}&proximity=77.4977,12.9716`;
        try {
            const responseData = await mapBoxClient.get(
                url,
                controller ? { signal: controller.signal } : {},
            );
            if (pendingGeocode !== controller) return;
            const searchResult = _.get(responseData, 'features', []);
            commit('update-location', searchResult);
        } catch (error) {
            if (error?.code !== 'ERR_CANCELED' && !error?.__CANCEL__) {
                throw error;
            }
        } finally {
            if (pendingGeocode === controller) {
                pendingGeocode = null;
            }
        }
    },

    async srpCall({ state, commit }) {
        const data = await mayaClient.get(
            `/search?lat=${state.center[1]}&long=${state.center[0]}&start=20201115t1250&end=20201115t1400`,
        );
        if (data && Object.prototype.hasOwnProperty.call(data, 'Sites')) {
            commit('update-srp-results', data.Sites);
            commit('update-total-pages', data.Sites.length);
            commit('update-paginated-srp-data', 1); // paginated srp result stored
            state.srpResults = data.Sites;
            commit('update-filtered-srp-results', state.srpResults);
        } else {
            throw data?.DisplayMsg || 'Unable to load parking results';
        }
    },

    updateCenterSrp({ state, commit }) {
        const ys = state.paginateSrpResults.reduce((long, site) => {
            return long + site.Long;
        }, 0);
        const xs = state.paginateSrpResults.reduce((a, site) => {
            return a + site.Lat;
        }, 0);
        commit('update-map-config', [
            ys / state.paginateSrpResults.length,
            xs / state.paginateSrpResults.length,
        ]);
    },

    getFromRecent({ state }) {
        const raw = getStoredValue('recent');
        try {
            state.recentSearch = raw ? JSON.parse(raw) : [];
        } catch {
            reportError(recentSearchError, {
                source: 'map',
                failure: 'recent_search_cache',
            });
            state.recentSearch = [];
        }
        if (!Array.isArray(state.recentSearch)) {
            state.recentSearch = [];
        }
        return state.recentSearch;
    },

    updateUsersCurrentLocation({ commit }, center) {
        commit('update-user-location', center);
    },

    // Update zoom value
    updateZoomValue({ commit }, zoomValue) {
        commit('update-map-zoom', zoomValue);
    },

    // Update filter Array
    updateFilter({ commit }, { name, value }) {
        if (!name || !value || typeof value !== 'object') {
            reportError(invalidFilterError, {
                source: 'map',
                failure: 'invalid_filter',
            });
            console.error('Invalid filter data', { name, value });
            return;
        }

        const filterObj = {
            name: name,
            minValue: value.min ?? 0,
            maxValue: value.max ?? Infinity,
        };

        commit('update-filter-array', filterObj);
    },

    // removeFilterByName action to remove a filter by its name
    removeFilterByName({ state }, filterName) {
        state.filters = state.filters.filter(
            (filter) => filter.name !== filterName,
        );
    },

    // updateSort action to track selected sort option
    updateSort({ commit }, { name, order }) {
        commit('update-sort', { name, order });
    },
};

export default {
    namespaced: true,
    state,
    getters,
    mutations,
    actions,
};
