import { mount, flushPromises } from '@vue/test-utils';
import { createStore } from 'vuex';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrganismUserGeneralInfo from '@/components/organisms/OrganismUserGeneralInfo.vue';
import { UserType } from '@/constant/enums';
import { mayaClient } from '@/services/api';

vi.mock('@/services/api', () => ({
    mayaClient: {
        post: vi.fn(),
    },
}));

const stubs = {
    UserKyc: { template: '<div />' },
    FormInput: { template: '<input />' },
    RadioInput: { template: '<input type="radio" />' },
    Form: {
        emits: ['submit'],
        template: '<form @submit.prevent="$emit(\'submit\')"><slot /></form>',
    },
};

const createWrapper = (userProfile) => {
    const updateUserInfo = vi.fn();
    const store = createStore({
        modules: {
            user: {
                namespaced: true,
                state: () => ({ userProfile }),
                mutations: {
                    'update-user-profile': vi.fn(),
                },
                actions: {
                    updateUserInfo,
                },
            },
        },
    });

    return {
        wrapper: mount(OrganismUserGeneralInfo, {
            global: { plugins: [store], stubs },
        }),
        updateUserInfo,
        store,
    };
};

describe('OrganismUserGeneralInfo.vue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('does not overwrite the numeric user Type with a string', async () => {
        const userProfile = {
            FullName: 'Test User',
            Type: UserType.Agent,
        };
        const { wrapper, store } = createWrapper(userProfile);

        expect(wrapper.vm.userType).toBe(wrapper.vm.userTypeData[1]);
        expect(store.state.user.userProfile.Type).toBe(UserType.Agent);
    });

    it('shows success only after the profile update resolves', async () => {
        const { wrapper, updateUserInfo } = createWrapper({
            FullName: 'Test User',
            Type: UserType.VO,
        });
        const toast = vi.fn();
        wrapper.vm.$buefy = { toast: { open: toast } };

        let resolveUpdate;
        updateUserInfo.mockReturnValue(
            new Promise((resolve) => {
                resolveUpdate = resolve;
            }),
        );

        wrapper.vm.saveProfile();
        await flushPromises();
        expect(toast).not.toHaveBeenCalled();

        resolveUpdate();
        await flushPromises();
        expect(toast).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'is-success' }),
        );
    });

    it('shows an error toast when the profile update fails', async () => {
        const { wrapper, updateUserInfo } = createWrapper({
            FullName: 'Test User',
            Type: UserType.VO,
        });
        const toast = vi.fn();
        wrapper.vm.$buefy = { toast: { open: toast } };
        updateUserInfo.mockRejectedValue(new Error('Bad Request'));

        await wrapper.vm.saveProfile();
        await flushPromises();
        expect(toast).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'is-danger' }),
        );
        expect(mayaClient.post).not.toHaveBeenCalled();
    });
});
