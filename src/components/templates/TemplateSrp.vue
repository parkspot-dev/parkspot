<template>
    <div class="srp-container">
        <!--
            Phase 2.5 heading hygiene: ship a semantic <h1> for SEO +
            a11y. The visible UI already has "Spots found: N" as a
            running headline; an additional visible H1 would crowd the
            map+list layout, so it's screen-reader-only. The text comes
            from `PageSrp.vue` (route-aware: "Car Parking near
            {location} | ParkSpot" or the generic fallback).
        -->
        <h1 class="sr-only">{{ headline }}</h1>
        <div class="srp-control">
            <SearchInput
                class="map-search"
                @changed="onChange"
            ></SearchInput>
        </div>
        <div class="srp-top-bar">
            <div class="srp-results-heading">
                <div class="spots-found-summary">
                    <span class="material-symbols-outlined spots-found-icon">
                        local_parking
                    </span>
                    <span class="spots-found-count">{{
                        filteredSpots.length
                    }}</span>
                    <span class="spots-found-label">
                        {{
                            filteredSpots.length === 1
                                ? 'Parking spot ready near you'
                                : 'Parking spots ready near you'
                        }}
                    </span>
                </div>
                <div class="filter-sort-group">
                    <div
                        class="filter-dropdown"
                        :class="{ active: isFilterContainerOpen }"
                        @click="showFilters"
                    >
                        <span class="material-symbols-outlined filter-icon">
                            tune
                        </span>
                        <span>Filters</span>
                        <span
                            class="material-symbols-outlined arrow-icon"
                            :class="{ rotate: isFilterContainerOpen }"
                        >
                            keyboard_arrow_down
                        </span>
                    </div>
                    <div class="sort">
                        <div class="text">Sort By:</div>
                        <div class="sort-dropdown">
                            <FilterDropdown
                                :options="sortFilterOptions"
                                :searchable="false"
                                :selected-value="selectedSort.name"
                                :removable="false"
                                label="Select"
                                @remove="removeFilter('rent')"
                                @update="sortFilteredResults($event, 'asc')"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <div v-if="isFilterContainerOpen" class="filters">
                <FilterDropdown
                    :options="distanceFilterOptions"
                    :searchable="false"
                    :selected-value="filterSelectedValues.distance"
                    label="Search Within"
                    @remove="removeFilter('distance')"
                    @update="addFilter('distance', $event)"
                />

                <FilterDropdown
                    :options="rentFilerOptions"
                    :searchable="false"
                    :selected-value="filterSelectedValues.rent"
                    label="Rent Range"
                    @remove="removeFilter('rent')"
                    @update="addFilter('rent', $event)"
                />

                <FilterDropdown
                    :options="statusFilterOptions"
                    :searchable="false"
                    :selected-value="filterSelectedValues.status"
                    label="Availability"
                    @remove="removeFilter('status')"
                    @update="handleStatusFilter('status', $event)"
                />
            </div>
        </div>
        <div class="srp-main">
            <div class="srp-lists">
                <div
                    v-if="filteredSpots && filteredSpots.length > 0"
                    class="srp-list-items"
                >
                    <MoleculeSRPCard
                        v-for="spot in filteredSpots"
                        :ref="(el) => registerCardRef(el, spot)"
                        :key="spot.ID"
                        :spot="spot"
                        @on-details="details(spot)"
                    ></MoleculeSRPCard>
                </div>
                <div v-else class="srp-empty-state">
                    <div class="empty-icon-wrap">
                        <span class="material-symbols-outlined empty-icon">
                            location_off
                        </span>
                    </div>
                    <h2 class="empty-title">No parking spots found</h2>
                    <p class="empty-subtitle">
                        {{
                            hasActiveFilters
                                ? 'No spots match your current filters. Try clearing filters or searching another area.'
                                : 'We could not find any parking spots here yet. Try searching a nearby area above.'
                        }}
                    </p>
                    <button
                        v-if="hasActiveFilters"
                        type="button"
                        class="empty-reset-btn"
                        @click="resetAllFilters"
                    >
                        Reset Filters
                    </button>
                </div>
            </div>
            <div class="srp-map">
                <MapContainer
                    :key="reRender"
                    :center="center"
                    :spots-list="spots"
                    class="map-container"
                ></MapContainer>
            </div>
        </div>
    </div>
</template>

<script>
import MoleculeSRPCard from '../molecules/MoleculeSRPCard.vue';
import MapContainer from '../extras/MapContainer.vue';
import SearchInput from '../extras/SearchInput.vue';
import { mapState } from 'vuex';
import vClickOutside from 'v-click-outside';
import FilterDropdown from '../global/FilterDropdown.vue';
import {
    DISTANCE_FILTER_OPTIONS,
    PAGE_H1,
    RENT_FILTER_OPTIONS,
    SORT_FILTER_OPTIONS,
    STATUS_FILTER_OPTIONS,
} from '@/constant/constant';
import FilterManager from '@/modules/filter';
import { track, EVENTS } from '@/lib/analytics';
import { createListImpressionTracker } from '@/lib/analytics/observer.js';
export default {
    name: 'TemplateSrp',
    directives: {
        clickOutside: vClickOutside.directive,
    },
    components: {
        MoleculeSRPCard,
        MapContainer,
        SearchInput,
        FilterDropdown,
    },
    props: {
        spots: {
            type: Array,
            default: () => [],
        },
        totals: {
            type: Number,
            default: 0,
        },
        reRender: {
            type: Number,
            default: 0,
        },
        currentPage: {
            type: Number,
            default: 1,
        },
        // Phase 2.5: H1 text for the prerendered HTML. Route-aware
        // copy ("Car Parking near {location}") is composed by the
        // route page (PageSrp) and passed in. The default keeps the
        // template usable standalone (storybook, snapshot tests).
        headline: {
            type: String,
            default: PAGE_H1.SRP_FALLBACK,
        },
    },
    emits: ['changed', 'flyToSrp', 'details'],
    data() {
        return {
            center: null,
            statusFilterOptions: STATUS_FILTER_OPTIONS,
            distanceFilterOptions: DISTANCE_FILTER_OPTIONS,
            rentFilerOptions: RENT_FILTER_OPTIONS,
            sortFilterOptions: SORT_FILTER_OPTIONS,
            filterSelectedValues: {
                rent: '',
                distance: '',
                status: '',
            },
            filterManager: null,
            isFilterContainerOpen: false,
            // Phase 2.5 booking funnel: batched view_item_list tracker.
            // Lazily created on mount so SSR doesn't try to construct an
            // IntersectionObserver. `spotMetaById` lets us look up the
            // full spot record when a card crosses the viewport — the
            // tracker only sees ids.
            impressionTracker: null,
            spotMetaById: Object.create(null),
        };
    },
    computed: {
        ...mapState('map', [
            'selectedLocation',
            'filters',
            'filteredSpots',
            'selectedSort',
        ]),
        hasActiveFilters() {
            return Boolean(
                this.filterSelectedValues.distance ||
                    this.filterSelectedValues.rent ||
                    this.filterSelectedValues.status,
            );
        },
    },
    created() {
        this.filterManager = new FilterManager(this.$store, this);

        const methodsToBind = [
            'addFilter',
            'removeFilter',
            'handleStatusFilter',
            'loadFiltersFromQuery',
            'sortFilteredResults',
        ];

        methodsToBind.forEach((method) => {
            this[method] = (...args) => this.filterManager[method](...args);
        });
    },
    mounted() {
        const latlang = this.$route.query['latlng'];
        if (latlang) {
            this.center = latlang.split(',').map(Number).reverse();
        }
        // Load and apply filter values from the query parameters
        this.loadFiltersFromQuery();

        // Spin up the IntersectionObserver-backed batched impression
        // tracker. SSR-safe: factory returns a no-op handle when there's
        // no `window` or `IntersectionObserver`.
        this.impressionTracker = createListImpressionTracker({
            funnel_name: 'booking',
            stepIndex: 3,
            getItemMeta: (id) => {
                const spot = this.spotMetaById[id];
                if (!spot) return null;
                return {
                    item_id: spot.ID,
                    item_name: spot.Name,
                    price: spot.Rate,
                };
            },
        });
    },
    beforeUnmount() {
        if (this.impressionTracker) {
            this.impressionTracker.disconnect();
            this.impressionTracker = null;
        }
    },
    methods: {
        onPageChange(page) {
            this.$emit('changed', page);
        },
        details(spot) {
            // Per plan.md §2.5, selecting a spot card emits select_item
            // (booking funnel step 4) before the parent navigates the
            // user to /spot-details/:spotId.
            const id = spot && spot.ID ? spot.ID : spot;
            const meta = this.spotMetaById[id] || spot || {};
            track(EVENTS.SELECT_ITEM, {
                funnel_name: 'booking',
                step_index: 4,
                items: [
                    {
                        item_id: meta.ID || id,
                        item_name: meta.Name,
                        price: meta.Rate,
                    },
                ],
            });
            this.$emit('details', id);
        },
        onChange() {
            this.$emit('flyToSrp');
        },
        showFilters() {
            this.isFilterContainerOpen = !this.isFilterContainerOpen;
        },
        resetAllFilters() {
            ['distance', 'rent', 'status'].forEach((key) => {
                if (this.filterSelectedValues[key]) {
                    this.removeFilter(key);
                }
            });
        },
        registerCardRef(componentInstance, spot) {
            // Vue's `:ref="(el) => ..."` callback fires with `null` on
            // unmount; ignore those so we never feed nulls to the
            // observer. The card root <div> exposes itself via a
            // `cardRoot` template ref so we can hand the underlying
            // DOM node to IntersectionObserver.
            if (!componentInstance || !spot) return;
            this.spotMetaById[spot.ID] = spot;
            const el =
                componentInstance.$el ||
                componentInstance.cardRoot ||
                componentInstance;
            if (!el || !this.impressionTracker) return;
            this.impressionTracker.observe(el, spot.ID);
        },
    },
};
</script>

<style lang="scss" scoped>
.srp-container {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.25rem 2rem 2rem;
    width: 100%;

    .srp-control {
        display: flex;
        justify-content: center;
        width: 100%;

        .map-search {
            max-width: 720px;
            width: 100%;
        }
    }

    .srp-top-bar {
        background: var(--parkspot-white);
        border: 1px solid var(--parkspot-border-grey);
        border-radius: var(--border-default);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
        padding: 0.65rem 1.25rem;
        width: 100%;

        .srp-results-heading {
            align-items: center;
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            justify-content: space-between;
            min-height: 40px;

            .spots-found-summary {
                align-items: center;
                display: inline-flex;
                gap: 8px;

                .spots-found-icon {
                    background-color: var(--parkspot-status-pending-bg);
                    border-radius: var(--border-default);
                    color: var(--secondary-color);
                    font-size: 18px;
                    padding: 5px;
                }

                .spots-found-count {
                    color: var(--parkspot-black);
                    font-size: 16px;
                    font-weight: var(--bold-font);
                    line-height: 1;
                }

                .spots-found-label {
                    color: var(--parkspot-muted-black);
                    font-size: 14px;
                    font-weight: var(--semi-bold-font);
                }
            }

            .filter-sort-group {
                align-items: center;
                display: flex;
                flex-wrap: wrap;
                gap: 1rem;
            }

            .filter-dropdown {
                align-items: center;
                background-color: var(--parkspot-white);
                border: 1px solid var(--parkspot-border-grey);
                border-radius: 16px;
                color: var(--parkspot-black);
                cursor: pointer;
                display: flex;
                font-size: 13px;
                font-weight: var(--semi-bold-font);
                gap: 6px;
                padding: 5px 12px;
                transition:
                    background-color 0.2s ease,
                    border-color 0.2s ease;
                user-select: none;
                width: auto;

                .filter-icon,
                .arrow-icon {
                    color: var(--parkspot-black);
                    font-size: 18px;
                }

                &:hover {
                    background-color: var(--parkspot-status-pending-bg);
                    border-color: var(--secondary-color);
                }

                &.active {
                    border-color: var(--secondary-color);
                    background-color: var(--parkspot-status-pending-bg);
                }
            }

            .sort {
                align-items: center;
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                position: relative;

                .sort-dropdown {
                    align-items: center;
                    display: flex;
                    justify-content: center;
                }

                .text {
                    align-items: center;
                    color: var(--parkspot-muted-black);
                    display: flex;
                    font-size: 13px;
                    font-weight: var(--semi-bold-font);
                    justify-content: center;
                }
            }
        }

        .filters {
            animation: fadeInTop 0.25s ease-out;
            border-top: 1px solid var(--parkspot-border-grey);
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            margin-top: 10px;
            padding-top: 12px;
            position: relative;
        }
    }

    @keyframes fadeInTop {
        0% {
            opacity: 0;
            transform: translateY(-8px);
        }
        100% {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .srp-main {
        align-items: stretch;
        display: flex;
        gap: 1.25rem;
        width: 100%;
    }

    .srp-lists {
        flex: 0 0 460px;
        max-width: 100%;
    }

    .srp-empty-state {
        align-items: center;
        background: var(--parkspot-white);
        border: 1px solid var(--parkspot-border-grey);
        border-radius: var(--border-default);
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 2.5rem 1.5rem;
        text-align: center;

        .empty-icon-wrap {
            align-items: center;
            background-color: var(--parkspot-status-pending-bg);
            border-radius: 50%;
            display: flex;
            height: 56px;
            justify-content: center;
            width: 56px;

            .empty-icon {
                color: var(--secondary-color);
                font-size: 28px;
            }
        }

        .empty-title {
            color: var(--parkspot-black);
            font-size: 18px;
            font-weight: var(--bold-font);
            margin: 4px 0 0;
        }

        .empty-subtitle {
            color: var(--parkspot-muted-grey);
            font-size: 13px;
            line-height: 1.5;
            margin: 0;
            max-width: 320px;
        }

        .empty-reset-btn {
            background-color: var(--secondary-color);
            border: none;
            border-radius: var(--border-default);
            color: var(--parkspot-white);
            cursor: pointer;
            font-size: 13px;
            font-weight: var(--bold-font);
            margin-top: 6px;
            padding: 8px 18px;
            transition: opacity 0.2s ease;

            &:hover {
                opacity: 0.9;
            }
        }
    }

    .srp-list-items {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        max-height: 68vh;
        overflow-y: auto;
        padding: 2px 6px 12px 2px;
        width: 100%;

         * {
            flex-shrink: 0;
        }

        &::-webkit-scrollbar {
            width: 5px;
        }

        &::-webkit-scrollbar-track {
            border-radius: 10px;
            box-shadow: inset 0 0 5px var(--parkspot-border-grey);
        }

        &::-webkit-scrollbar-thumb {
            background: var(--secondary-color);
            border-radius: 10px;
        }

        &::-webkit-scrollbar-thumb:hover {
            background: var(--secondary-color);
        }
    }

    .srp-map {
        border: 1px solid var(--parkspot-border-grey);
        border-radius: var(--border-default);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
        display: flex;
        flex: 1;
        height: 68vh;
        min-height: 550px;
        overflow: hidden;
        width: 100%;
    }

    .map-container,
    :deep(#map) {
        flex: 1;
        height: 100% !important;
        min-height: 100% !important;
        position: relative;
        width: 100%;
    }
}

.rotate {
    transform: rotate(180deg);
    transition: transform 0.25s ease;
}

@media only screen and (max-width: 1024px) {
    .srp-container {
        padding: 1.25rem 2rem 2rem;
    }

    .srp-container .srp-main {
        flex-direction: column-reverse;
    }

    .srp-container .srp-lists {
        flex: none;
        width: 100%;
    }

    .srp-container .srp-list-items {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        max-height: none;
        overflow-y: visible;
        padding: 0;
    }

    .srp-container .srp-map {
        flex: none;
        height: 450px;
        min-height: 450px;
        width: 100%;
    }
}

@media only screen and (max-width: 700px) {
    .srp-container {
        padding: 1rem 1.5rem 2rem;
    }
}

@media (max-width: 600px) {
    .srp-container .srp-map {
        height: 380px;
        min-height: 380px;
    }

    .srp-results-heading {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;

        p {
            align-self: flex-start;
            margin-top: 12px;
        }
    }

    .sort {
        width: 100%;
        justify-content: flex-start;
        gap: 8px;
    }

    .text {
        justify-content: flex-start;
    }
}

@media only screen and (max-width: 500px) {
    .srp-container {
        padding: 1rem 1rem 2rem;
    }

    .srp-container .srp-list-items {
        grid-template-columns: 1fr;
    }
}
</style>
