<template>
    <div v-if="visible" class="dialog-overlay">
        <div class="dialog-content">
            <div class="refund-row">
                <label for="refundAmountInput">Refund Amount:</label>
                <b-input
                    id="refundAmountInput"
                    v-model="refundAmount"
                    :max="paymentAmount"
                    type="number"
                ></b-input>
            </div>

            <div class="security-deposit-row">
                <b-field>
                    <b-checkbox v-model="isSecurityDeposit">
                        Security Deposit
                    </b-checkbox>
                </b-field>
            </div>

            <div class="error-message-container">
                <p v-if="refundAmount > paymentAmount" class="error">
                    Refund amount cannot exceed payment amount.
                </p>
            </div>

            <div class="buttons">
                <b-button @click="cancel">Cancel</b-button>
                <b-button
                    :disabled="refundAmount > paymentAmount"
                    type="is-primary"
                    @click="confirm"
                >
                    Confirm
                </b-button>
            </div>
        </div>
    </div>
</template>

<script>
import { ref, watch } from 'vue';

export default {
    props: {
        paymentAmount: {
            type: Number,
            required: true,
        },
        visible: {
            type: Boolean,
        },
    },
    emits : ['cancel','confirm'],
    setup(props, { emit }) {
        const isSecurityDeposit = ref(false);
        const refundAmount = ref(props.paymentAmount);
        watch(
            () => props.visible,
            (isVisible) => {
                if (isVisible) {
                    refundAmount.value = props.paymentAmount;
                }
            },
        );

        const cancel = () => {
            emit('cancel');
        };

        const confirm = () => {
            emit('confirm', {
                isSecurityDeposit: isSecurityDeposit.value,
                refundAmount: refundAmount.value,
            });
        };

        return {
            cancel,
            confirm,
            isSecurityDeposit,
            refundAmount,
        };
    },
};
</script>

<style scoped>
.buttons {
    display: flex;
    justify-content: flex-end;
}

.dialog-overlay {
    align-items: center;
    background-color: rgba(0, 0, 0, 0.05);
    display: flex;
    height: 100%;
    justify-content: center;
    left: 0;
    position: fixed;
    top: 0;
    width: 100%;
    z-index: 40;
}

.dialog-content {
    background-color: white;
    border-radius: 12px;
    padding: 36px;
    width: 28%;
}

.error-message-container {
    margin: 8px 0px;
    min-height: 20px;
}

.refund-row {
    align-items: center;
    display: flex;
    justify-content: flex-start;
}

.refund-row label {
    margin-right: 12px;
}

.security-deposit-row {
    display: flex;
    justify-content: flex-start;
    margin-top: 24px;
}

@media (max-width: 768px) {
    .dialog-content {
        max-width: 400px;
        padding: 24px;
        width: 90%;
    }

    .refund-row {
        align-items: center;
        flex-direction: row;
        gap: 12px;
        margin-bottom: 16px;
    }

    .refund-row label {
        font-size: 1rem;
        margin-bottom: 0;
        margin-right: 0;
        white-space: nowrap;
        width: auto;
    }

    .refund-row :deep(.control) {
        flex: 1;
        min-width: 0;
    }

    .security-deposit-row {
        margin-bottom: 16px;
        margin-top: 16px;
    }
}
</style> 