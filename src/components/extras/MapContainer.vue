<template>
    <div id="map" ref="mapContainer" style="min-height: 550px">
        <p v-if="mapUnavailable" class="map-unavailable">
            Map is unavailable on this device. Parking details are still shown
            below.
        </p>
    </div>
</template>

<script>
import mapboxgl from 'mapbox-gl';
import { mapActions, mapGetters, mapMutations, mapState } from 'vuex';
import { getValueFromFirebase } from '../../firebase';
import { reportError } from '../../telemetry';
export default {
    name: 'MapContainer',
    props: {
        /**
         * map drag option for form only
         */
        drag: {
            type: Boolean,
            default: false,
        },
        spotsList: {
            type: Array,
            default: null,
        },
        // Spot Details
        // spotDetails = {
        //     "ID": "Blr#Koramangala#Compound",
        //     "Name": "Koramangala: Compound Parking",
        //     "Address": "84, Industrial area, Koramangala 5th Block, 3rd cross",
        //     "Lat": 12.932313,
        //     "Long": 77.615359,
        //     "Rate": 4000,
        //     "Distance": 0
        // }
        spotDetails: {
            type: Object,
            default: null,
        },
        center: {
            type: Array,
            default: () => [77.588585, 12.968304],
        },
        // zoom value configuration for the map
        zoom: {
            type: Number,
            default: 11,
        },
    },
    emits: ['location'],
    data() {
        return {
            accessToken: null,
            img: '/assets/ps_logo_mini.png',
            map: null, // map for mapbox
            marker: null, // marker for location
            markers: [],
            mapUnavailable: false,
            isUnmounted: false,
        };
    },
    computed: {
        ...mapGetters({
            mapConfig: 'map/getMapConfig',
            mapCenter: 'map/getNewMapCenter',
            userLocation: 'map/getUserLocation',
        }),
        ...mapState('map', ['userCurrentLocation', 'filteredSpots']),
    },

    watch: {
        userLocation() {
            this.renderMap();
        },

        filteredSpots(newSpots) {
            this.updateMarkers(newSpots);
        },
    },

    mounted() {
        this.updateMapConfig(this.center);
        this.updateZoomValue(this.zoom);
        this.getMapAccessToken()
            .then(() => this.renderMap())
            .catch((error) => this.handleMapError(error));
    },

    beforeUnmount() {
        // The token request is async. If the user leaves before it
        // resolves, renderMap() must not run for this dead instance.
        this.isUnmounted = true;
    },

    unmounted() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        // Without this, re-mounting MapContainer into the same #map
        // container (e.g. on pagination) leaks the previous Mapbox GL
        // instance and triggers "map re-initialization into a non-empty
        // container" warnings.
        if (typeof this.map?.remove === 'function') {
            try {
                this.map.remove();
            } catch (error) {
                reportError(error, { source: 'map_cleanup' });
            }
        }
        this.map = null;
    },

    methods: {
        ...mapMutations({
            updateMapConfig: 'map/update-map-config',
        }),
        ...mapActions('map', ['updateUsersCurrentLocation', 'updateZoomValue']),
        isValidLngLat(value) {
            return (
                Array.isArray(value) &&
                value.length === 2 &&
                typeof value[0] === 'number' &&
                typeof value[1] === 'number'
            );
        },

        recenterMap(center) {
            if (!this.map || !this.isValidLngLat(center)) return;

            this.map.flyTo({ center });
            this.marker?.setLngLat(center);
        },
        renderMap() {
            if (
                this.isUnmounted ||
                !this.accessToken ||
                this.map ||
                this.mapUnavailable
            ) {
                return;
            }
            // Use only our own element. Every instance uses id="map", so a
            // getElementById lookup can return another instance's container.
            const container = this.$refs.mapContainer;
            if (!container) {
                this.handleMapError(new Error('Map container not found'));
                return;
            }

            try {
                if (
                    typeof mapboxgl.supported === 'function' &&
                    !mapboxgl.supported()
                ) {
                    this.handleMapError(new Error('WebGL is not supported'));
                    return;
                }
                mapboxgl.accessToken = this.accessToken;

                // Create map
                this.map = new mapboxgl.Map({
                    ...this.mapConfig,
                    container,
                });

                this.map.on?.('load', () => {
                    this.map?.resize?.();
                });

                if (typeof ResizeObserver !== 'undefined') {
                    this.resizeObserver = new ResizeObserver(() => {
                        this.map?.resize?.();
                    });
                    this.resizeObserver.observe(container);
                }

                // Missing sprite images (e.g. a style referencing an image that
                // was never registered) otherwise spam the console; swallow
                // them instead of letting them surface as warnings/errors.
                this.map.on('styleimagemissing', (e) => {
                    console.warn(`Mapbox style image missing: ${e.id}`);
                });

                // Create popup
                const popup = new mapboxgl.Popup({ offset: 25 }).setText(
                    'Your current location.',
                );

                // Create marker
                if (
                    this.filteredSpots &&
                    this.isValidLngLat(this.mapConfig.center)
                ) {
                    this.marker = new mapboxgl.Marker({
                        draggable: this.drag,
                    })
                        .setLngLat(this.mapConfig.center)
                        .setPopup(popup)
                        .addTo(this.map);
                }

                if (this.spotDetails && this.isValidLngLat(this.center)) {
                    const psMarker = document.createElement('div');
                    psMarker.className = 'marker';
                    psMarker.style.backgroundImage = `url(${this.img})`;
                    psMarker.style.width = '50px';
                    psMarker.style.height = '50px';
                    psMarker.style.backgroundSize = 'contain';
                    psMarker.style.backgroundRepeat = 'no-repeat';
                    psMarker.style.backgroundPosition = 'center';
                    const psPopup = this.getPsPopup(this.spotDetails);
                    new mapboxgl.Marker(psMarker)
                        .setLngLat(this.center)
                        .setPopup(psPopup)
                        .addTo(this.map);

                    // Create user current location marker
                    if (
                        this.userCurrentLocation &&
                        typeof this.userCurrentLocation === 'object' &&
                        typeof this.userCurrentLocation.lng === 'number' &&
                        typeof this.userCurrentLocation.lat === 'number'
                    ) {
                        new mapboxgl.Marker({ draggable: this.drag })
                            .setLngLat([
                                this.userCurrentLocation.lng,
                                this.userCurrentLocation.lat,
                            ])
                            .setPopup(popup)
                            .addTo(this.map);
                    }
                }

                if (this.drag && this.marker) {
                    this.map.on('click', (e) => {
                        this.marker
                            .setPopup(popup)
                            .setLngLat(e.lngLat)
                            .addTo(this.map);
                        const { lng, lat } = this.marker.getLngLat();
                        this.updateMapConfig([lng, lat]);
                        this.$emit('location', { lng, lat });
                    });

                    this.marker.on('dragend', () => {
                        const { lng, lat } = this.marker.getLngLat();
                        this.updateMapConfig([lng, lat]);
                        this.$emit('location', { lng, lat });
                    });
                }

                // Add parking site markers
                // Only run when we have spots list
                if (this.filteredSpots) {
                    this.updateMarkers();
                }
            } catch (error) {
                this.handleMapError(error);
            }
        },

        handleMapError(error) {
            this.mapUnavailable = true;
            reportError(error, { source: 'map_init' });
        },

        // Get map access token from cookies
        getMapAccessTokenFromCookie() {
            const cookies = document.cookie.split(';');
            for (const cookie of cookies) {
                let [key, value] = cookie.split('=');
                key = key.trim();
                if (key === 'mapAccessToken') {
                    return value;
                }
            }
            return null;
        },

        // Set map access token in cookies
        setMapAccessTokenInCookies(mapAccessToken) {
            const date = new Date();
            date.setTime(date.getTime() + 15 * 24 * 60 * 60 * 1000);
            const expires = `expires=${date.toUTCString()}`;
            document.cookie = `mapAccessToken=${mapAccessToken}; ${expires}; path=/`;
            this.accessToken = mapAccessToken;
        },

        async getMapAccessToken() {
            let mapAccessToken = this.getMapAccessTokenFromCookie();
            if (mapAccessToken) {
                // If map access token is present in cookie
                this.accessToken = mapAccessToken;
            } else {
                // If not present in cookie
                const keys = await getValueFromFirebase(
                    `/app-config/mapbox-access-data`,
                );

                // Check if we are getting keys from firebase
                if (keys && keys.length > 0) {
                    const randomIndex = Math.floor(Math.random() * keys.length);
                    const selectedKey = keys[randomIndex];
                    mapAccessToken = selectedKey.token;
                    this.setMapAccessTokenInCookies(mapAccessToken);
                } else {
                    console.error('Error while fetching map access token');
                }
            }
        },

        getPsPopup(spot) {
            const encodedSpotId = encodeURIComponent(spot.ID);
            const popupHTML = `
        <style>
            .name {
                font-weight: bold;
                font-size: 1rem;
            }

            .address {
                font-size: 0.75rem;
            }

            .btn-container {
                align-content: space-around;
                display: flex;
                flex-direction: row;
                flex-wrap: wrap;
                margin-top: 1rem;

            }

            .btn {
                align-items: center;
                background-color: #ffe08a;
                border-radius: 8px;
                border-color: #dbdbdb;
                border-width: 2px;
                cursor: pointer;
                font-size: .75rem;
                font-weight: 700;
                justify-content: center;
                margin:4px;
                padding-bottom: calc(.5em - 1px);
                padding-left: 1em;
                padding-right: 1em;
                padding-top: calc(.5em - 1px);
                text-align: center;
                white-space: nowrap;
            }
        </style>
        <div>
            <div class="name">${spot.Name}</div>
            <div class="address"> ${spot.Address}
                <div>India</div>
            </div>
            <div  style="
                 display: inline-block; 
                 padding: 4px 10px; 
                 border-radius: 8px; 
                 font-weight: 600; 
                 color: ${spot.SlotsAvailable ? '#166534' : '#991b1b'}; 
                 background-color: ${spot.SlotsAvailable ? '#bbf7d0' : '#fecaca'};
                 " >${spot.SlotsAvailable ? 'Available' : 'Rented Out'}</div>
        </div>
        <div style="margin-top:.5rem"><b>Distance: </b> ${spot.Distance} Km</div>
        <div><b>Rent: </b> &#8377; ${spot.Rate}/- </div>
        <div class="btn-container">
            <a href="https://www.google.com/maps/search/?api=1&query=${spot.Lat},${spot.Long}" target="_blank">
          <button class="btn">
             Navigate
          </button>
        </a>
            <a href="https://www.parkspot.in/spot-details/${encodedSpotId}" target="_blank">
          <button class="btn">
             View Spot
          </button>
        </a>
        </div>`;

            return new mapboxgl.Popup({ offset: 25 }).setHTML(popupHTML);
        },

        updateMarkers() {
            if (!this.map || !this.filteredSpots) return;

            // Remove existing markers
            if (this.markers) {
                this.markers.forEach((marker) => marker.remove());
            }
            this.markers = [];

            this.filteredSpots.forEach((spot) => {
                if (
                    typeof spot.Long !== 'number' ||
                    typeof spot.Lat !== 'number'
                )
                    return;
                const psMarker = document.createElement('div');
                psMarker.className = 'marker';
                psMarker.style.backgroundImage = `url(${this.img})`;
                psMarker.style.width = '50px';
                psMarker.style.height = '50px';
                psMarker.style.backgroundSize = 'contain';
                psMarker.style.backgroundRepeat = 'no-repeat';
                psMarker.style.backgroundPosition = 'center';

                const psPopup = this.getPsPopup(spot);
                const marker = new mapboxgl.Marker(psMarker)
                    .setLngLat([spot.Long, spot.Lat])
                    .setPopup(psPopup)
                    .addTo(this.map);

                this.markers.push(marker);
            });
        },
    },
};
</script>

<style lang="scss" scoped>
/* stylelint-disable-next-line selector-max-id */
#map {
    width: 100%;
    height: 100%;
    min-height: 550px;
}

.map-unavailable {
    color: var(--parkspot-black);
    font-size: 0.875rem;
    padding: 8px 0;
}
</style>
