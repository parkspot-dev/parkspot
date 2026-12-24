<template>
    <div ref="cardRoot" class="custom-card" @click="onDetails">
        <div class="card-primary">
            <div class="card-info">
                <div class="card-header-row">
                    <div class="card-title">
                        <p>
                            {{ spot.Name }}
                        </p>
                    </div>
                    <b-tag type="is-success" class="card-rating">
                        {{ spot.Rating }} <span>★</span>
                    </b-tag>
                </div>

                <div class="card-location">
                    <span class="location-icon">
                        <AtomIcon :icon="'map-marker'"></AtomIcon>
                    </span>
                    <p class="location-text">
                        {{ spot.Address }}
                    </p>
                </div>
            </div>
            <div class="card-distance">
                <p class="distance-text">
                    <span class="text-color"> {{ spot.Distance }} KM </span>
                </p>
            </div>
        </div>

        <div class="card-secondary">
            <div class="card-rate">
                <p class="rate-text">
                    <span class="rate-icon">
                        <AtomIcon :icon="'tag'"></AtomIcon>
                    </span>
                    <span class="rate-amount">₹ {{ spot.Rate }}</span>
                    <span class="rate-unit">/{{ spot.RentUnit }}</span>
                </p>
            </div>

            <div class="card-spot">
                <p>
                    <span
                        v-if="getAvailability(spot.SlotsAvailable)"
                        class="card-spot-green"
                    >
                        Available
                    </span>
                    <span v-else class="card-spot-red"> Rented Out </span>
                </p>
            </div>
        </div>
    </div>
</template>

<script>
import AtomIcon from '../atoms/AtomIcon.vue';
export default {
    name: 'MoleculeSRPCard',
    components: {
        AtomIcon,
    },
    props: {
        spot: {
            type: Object,
            required: true,
        },
    },
    emits: ['on-details'],
    methods: {
        onDetails() {
            this.$emit('on-details', this.spot.ID);
        },
        getAvailability(spot) {
            if (spot > 0) {
                return true;
            }
            return false;
        },
    },
};
</script>

<style lang="scss" scoped>
.custom-card {
    background: var(--parkspot-white);
    border: 1px solid var(--parkspot-border-grey);
    border-radius: var(--border-default);
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
    cursor: pointer;
    flex-shrink: 0;
    max-width: 500px;
    overflow: hidden;
    padding: 1.1rem 1.2rem;
    position: relative;
    transition:
        transform 0.2s ease,
        box-shadow 0.2s ease,
        border-color 0.2s ease;

    &:hover {
        border-color: var(--secondary-color);
        box-shadow: 0 8px 20px rgba(0, 133, 173, 0.14);
        transform: translateY(-2px);
    }

    .card-primary {
        align-items: flex-start;
        display: flex;
        gap: 12px;
        justify-content: space-between;
    }

    .card-info {
        flex: 1;
        min-width: 0;
    }

    .card-header-row {
        align-items: center;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .card-secondary {
        align-items: center;
        border-top: 1px solid var(--parkspot-border-grey);
        display: flex;
        justify-content: space-between;
        margin-top: 0.85rem;
        padding-top: 0.75rem;
    }

    .card-title {
        color: var(--parkspot-black);
        /* stylelint-disable-next-line value-no-vendor-prefix */
        display: -webkit-box;
        font-size: 16px;
        font-weight: var(--bold-font);
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 1;
    }

    .card-location {
        align-items: flex-start;
        color: var(--parkspot-muted-black);
        display: flex;
        font-size: 13px;
        gap: 6px;
        line-height: 1.35;
        margin-top: 8px;
        position: relative;

        .location-icon {
            color: var(--secondary-color);
            flex-shrink: 0;
            font-size: 16px;
            margin-top: 1px;
        }

        .location-text {
            -webkit-box-orient: vertical;
            /* stylelint-disable-next-line value-no-vendor-prefix */
            display: -webkit-box;
            -webkit-line-clamp: 2;
            font-size: 13px;
            overflow: hidden;
            word-wrap: break-word;
        }
    }

    .card-rating {
        margin-bottom: unset;
    }

    .card-distance {
        background-color: var(--parkspot-status-pending-bg);
        border-radius: var(--border-default);
        flex-shrink: 0;
        padding: 5px 10px;
        text-align: center;
        white-space: nowrap;
    }

    .distance-text {
        font-size: 12px;
        font-weight: var(--bold-font);
        line-height: 1.2;
    }

    .text-color {
        color: var(--secondary-color);
    }

    .card-rate {
        align-items: center;
        display: flex;

        .rate-text {
            align-items: baseline;
            display: flex;
            gap: 4px;
        }

        .rate-amount {
            color: var(--parkspot-black);
            font-size: 16px;
            font-weight: var(--bold-font);
        }

        .rate-unit {
            color: var(--parkspot-muted-grey);
            font-size: 12px;
            font-weight: var(--semi-bold-font);
        }
    }

    .rate-icon {
        color: var(--parkspot-green);
        margin-right: 2px;
    }

    .card-spot-red {
        background-color: var(--parkspot-status-failed-bg);
        border-radius: 999px;
        color: var(--parkspot-red);
        display: inline-block;
        font-size: 12px;
        font-weight: var(--bold-font);
        padding: 3px 10px;
    }

    .card-spot-green {
        font-weight: var(--bold-font);
        color: var(--parkspot-green);
    }

    .card-btn {
        font-weight: var(--bold-font);
    }
}
</style>
