import axiosConfig from '../src/utils/axiosConfig';
import {
    fetchPosOwnerRequisitions,
    fetchPosProductCategories,
    fetchPosQuotationPricing,
    savePosDamageItem,
    updatePosOwnerRequisitionPayment,
} from '../src/utils/posService';

jest.mock('../src/utils/axiosConfig', () => ({
    __esModule: true,
    default: {
        post: jest.fn(),
        get: jest.fn(),
    },
}));

describe('POS product category service', () => {
    it('fetches categories from the existing backend category data', async () => {
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({
            data: {categories: [{id: 10, category_name: 'Glass'}]},
        });

        await expect(fetchPosProductCategories()).resolves.toEqual([
            {id: 10, category_name: 'Glass'},
        ]);
        expect(axiosConfig.get).toHaveBeenCalledWith(
            '?action=mobile-pos-product-categories',
        );
    });

    it('supports the alternate data response envelope during backend rollout', async () => {
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({
            data: {data: [{id: 11, category_name: 'Hardware'}]},
        });

        await expect(fetchPosProductCategories()).resolves.toEqual([
            {id: 11, category_name: 'Hardware'},
        ]);
    });

    it('returns an empty list for malformed category responses', async () => {
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({
            data: {categories: {}, data: 'invalid'},
        });

        await expect(fetchPosProductCategories()).resolves.toEqual([]);
    });
});

describe('POS quotation pricing service', () => {
    it('fetches and normalizes configurable pricing entries', async () => {
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({
            data: {
                pricing: [{
                    width: '48',
                    height: '48',
                    unit: 'IN',
                    glass_color: 'Clear Glass',
                    thickness: '5',
                    aluminum_profile: 'Black',
                    price_per_sq_ft: '281.25',
                }],
            },
        });

        await expect(fetchPosQuotationPricing()).resolves.toEqual([{
            width: 48,
            height: 48,
            unit: 'IN',
            glass_color: 'Clear Glass',
            thickness: 5,
            aluminum_profile: 'Black',
            price_per_sq_ft: 281.25,
        }]);
        expect(axiosConfig.get).toHaveBeenCalledWith(
            '?action=mobile-pos-quotation-pricing',
        );
    });

    it('rejects malformed pricing responses', async () => {
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({data: {pricing: {}}});
        await expect(fetchPosQuotationPricing()).rejects.toThrow('Unable to load quotation pricing.');
    });
});

describe('POS damage service', () => {
    it('submits the product and quantity for server-side stock deduction', async () => {
        (axiosConfig.post as jest.Mock).mockResolvedValueOnce({
            data: {result: true, damage_id: 42},
        });

        const payload = {
            branch_id: 3,
            cashier_id: 9,
            product_id: 17,
            item_name: 'Glass Panel',
            quantity: 2,
            description: 'Cracked during handling',
        };

        await savePosDamageItem(payload);

        expect(axiosConfig.post).toHaveBeenCalledWith(
            '?action=mobile-pos-save-damage',
            payload,
        );
    });
});

describe('owner requisition payment service', () => {
    it('submits an incremental payment with an idempotency key', async () => {
        (axiosConfig.post as jest.Mock).mockResolvedValueOnce({
            data: {result: true, message: 'Payment saved successfully.'},
        });

        const payload = {
            requisition_id: 24,
            payment_id: 'payment-24-attempt-1',
            payment_amount: 500,
        };

        await updatePosOwnerRequisitionPayment(payload);

        expect(axiosConfig.post).toHaveBeenCalledWith(
            '?action=mobile-pos-update-owner-requisition-payment',
            payload,
        );
    });

    it('loads requisitions and payment balances from the server for the cashier branch', async () => {
        const items = [{
            id: 24,
            server_id: 24,
            total_amount: '5000.00',
            amount_paid: '100.00',
            balance: '4900.00',
            payment_remark: 'Pay later',
        }];
        (axiosConfig.get as jest.Mock).mockResolvedValueOnce({
            data: {result: true, items, applied_payment_ids: ['payment-24-attempt-1']},
        });

        await expect(fetchPosOwnerRequisitions(3, ['payment-24-attempt-1'])).resolves.toEqual({
            items,
            appliedPaymentIds: ['payment-24-attempt-1'],
        });
        expect(axiosConfig.get).toHaveBeenCalledWith(
            '?action=mobile-pos-owner-requisitions&branch_id=3&pending_payment_ids=%5B%22payment-24-attempt-1%22%5D',
        );
    });
});
