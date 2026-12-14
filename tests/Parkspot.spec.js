import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PagePaymentGateway from '../src/views/PagePaymentGateway.vue';

describe('PagePaymentGateway.vue', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('renders with mocked route', async () => {
        const push = vi.fn();
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({
                ok: true,
                json: () =>
                    Promise.resolve({
                        ErrorCode: 1,
                        DisplayMsg: 'Order failed',
                    }),
            }),
        );

        const wrapper = mount(PagePaymentGateway, {
            global: {
                stubs: {
                    'b-button': true, // stub third-party components
                },
                mocks: {
                    $route: {
                        params: { pathMatch: 'status' },
                        query: { order_id: '12345' },
                    },
                    $router: {
                        push,
                    },
                },
            },
        });

        await flushPromises();

        expect(wrapper.exists()).toBe(true);
        expect(push).toHaveBeenCalledWith({
            name: 'error',
            params: { msg: 'Order failed' },
        });
    });
});
