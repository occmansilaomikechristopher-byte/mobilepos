import axiosConfig from './axiosConfig';

const getAsyncStorage = () =>
    require('@react-native-async-storage/async-storage').default;

export const POS_COLLECTIONS_STORAGE_KEY = (branchId: number) =>
    `pos_collected_sales_${branchId}`;

export const getCollectedSaleIds = async (branchId: number): Promise<number[]> => {
    const value = await getAsyncStorage().getItem(POS_COLLECTIONS_STORAGE_KEY(branchId));
    try {
        const ids = value ? JSON.parse(value) : [];
        return Array.isArray(ids) ? ids.map(Number).filter(Number.isFinite) : [];
    } catch {
        return [];
    }
};

export const addCollectedSale = async (branchId: number, saleId: number) => {
    const ids = await getCollectedSaleIds(branchId);
    if (!ids.includes(Number(saleId))) {
        await getAsyncStorage().setItem(
            POS_COLLECTIONS_STORAGE_KEY(branchId),
            JSON.stringify([...ids, Number(saleId)]),
        );
    }
};

export interface PosProduct {
    id: number;
    product_code: string;
    product_name: string;
    category_id: number | null;
    category_name?: string | null;
    unit_price: string;
    quantity_on_hand: string;
    unit: string | null;
    image: string | null;
}

export interface PosProductCategory {
    id: number;
    category_name: string;
}

export interface CartItem {
    product_id: number;
    product_name: string;
    price: number;
    qty: number;
}

export const fetchPosProducts = async (
    branchId: number,
): Promise<PosProduct[]> => {
    const res = await axiosConfig.post('?action=mobile-pos-products', {
        branch_id: branchId,
    });
    return res.data?.products || [];
};

export const fetchPosProductCategories = async (): Promise<PosProductCategory[]> => {
    const res = await axiosConfig.get('?action=mobile-pos-product-categories');
    if (Array.isArray(res.data?.categories)) return res.data.categories;
    if (Array.isArray(res.data?.data)) return res.data.data;
    return Array.isArray(res.data) ? res.data : [];
};

export interface PosQuotationPricingEntry {
    width: number;
    height: number;
    unit: 'MM' | 'CM' | 'IN' | 'Ft' | 'M';
    glass_color: string;
    thickness: 5 | 6;
    aluminum_profile: 'Black' | 'White';
    price_per_sq_ft: number;
}

export const fetchPosQuotationPricing = async (): Promise<PosQuotationPricingEntry[]> => {
    const res = await axiosConfig.get('?action=mobile-pos-quotation-pricing');
    if (!Array.isArray(res.data?.pricing)) {
        throw new Error(res.data?.message || 'Unable to load quotation pricing.');
    }
    return res.data.pricing.map((item: any) => ({
        width: Number(item.width),
        height: Number(item.height),
        unit: item.unit,
        glass_color: String(item.glass_color),
        thickness: Number(item.thickness) as 5 | 6,
        aluminum_profile: item.aluminum_profile,
        price_per_sq_ft: Number(item.price_per_sq_ft),
    }));
};

export const updatePosProductStock = async (
    branchId: number,
    productId: number,
    addedQuantity: number,
) => {
    const res = await axiosConfig.post(
        '?action=mobile-pos-update-product-stock',
        {
            branch_id: branchId,
            product_id: productId,
            quantity: addedQuantity,
        },
    );
    return res.data;
};

export const updatePosProductPrice = async (
    productId: number,
    price: number,
) => {
    const res = await axiosConfig.post('?action=mobile-pos-update-product-price', {
        product_id: productId,
        unit_price: price,
    });
    return res.data;
};

export interface PosSale {
    id: number;
    invoice_no: string;
    subtotal: string;
    discount: string;
    total: string;
    payment: string;
    change_due: string;
    collection_status?: 'Pending' | 'Approved';
    created_at: string;
    cashier_id?: number;
    cashier_name?: string;
}

export interface PosSaleItem {
    product_id: number;
    product_name: string;
    price: string;
    qty: string;
    line_total: string;
}

export const fetchPosSales = async (
    branchId: number,
    from?: string,
    to?: string,
    cashierId?: number,
): Promise<PosSale[]> => {
    const res = await axiosConfig.post('?action=mobile-pos-sales', {
        branch_id: branchId,
        from: from || '',
        to: to || '',
        cashier_id: cashierId || 0,
    });
    return res.data?.sales || [];
};

export const fetchPosSaleDetails = async (
    saleId: number,
): Promise<{sale: PosSale; items: PosSaleItem[]} | null> => {
    const res = await axiosConfig.post('?action=mobile-pos-sale-details', {
        sale_id: saleId,
    });
    if (!res.data?.result) {
        return null;
    }
    return {sale: res.data.sale, items: res.data.items || []};
};

export const savePosSale = async (payload: {
    branch_id: number;
    cashier_id: number;
    discount: number;
    payment: number;
    items: CartItem[];
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-save-sale', payload);
    return res.data; // { result, message, invoice_no, subtotal, discount, total, change }
};

export const approvePosCollection = async (branchId: number, saleId: number) => {
    const res = await axiosConfig.post('?action=mobile-pos-approve-collection', {
        branch_id: branchId,
        sale_id: saleId,
    });
    return res.data;
};

export interface PosQuotationItem extends CartItem {
    description?: string;
    line_total?: string;
}

export interface PosQuotation {
    id: number;
    quotation_no: string;
    subtotal: string;
    discount: string;
    total: string;
    created_at: string;
}

export const savePosQuotation = async (payload: {
    branch_id: number;
    discount: number;
    tax_percentage: number;
    tax: number;
    items: PosQuotationItem[];
}) => {
    const res = await axiosConfig.post('?action=save_pos_quotation', payload);
    return res.data;
};

export const fetchPosQuotations = async (branchId?: number): Promise<PosQuotation[]> => {
    const query = branchId && branchId > 0
        ? `?action=get_pos_quotations&branch_id=${branchId}`
        : '?action=get_pos_quotations';
    const res = await axiosConfig.get(query);
    return res.data?.quotations || [];
};

export const fetchPosQuotationDetails = async (quotationId: number, branchId: number) => {
    const res = await axiosConfig.post('?action=get_pos_quotation_details', {
        quotation_id: quotationId,
        branch_id: branchId,
    });
    return res.data?.result ? res.data : null;
};

export const savePosDamageItem = async (payload: {
    branch_id: number;
    cashier_id: number;
    product_id?: number;
    item_name: string;
    quantity: number;
    description: string;
    image?: {uri: string; fileCopyUri?: string | null; name?: string; type?: string} | null;
}) => {
    let requestPayload: any = payload;
    let requestConfig: any = undefined;
    if (payload.image?.uri) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
            if (key !== 'image' && value !== undefined && value !== null) {
                formData.append(key, String(value));
            }
        });
        formData.append('damage_image', {
            uri: payload.image.fileCopyUri || payload.image.uri,
            name: payload.image.name || `damage-${Date.now()}.jpg`,
            type: payload.image.type || 'image/jpeg',
        } as any);
        requestPayload = formData;
        // Override the JSON default for this request so PHP parses the
        // multipart fields and uploaded picture together. React Native/Axios
        // adds the multipart boundary automatically.
        requestConfig = {
            timeout: 60000,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'multipart/form-data',
            },
        };
    }
    const res = requestConfig
        ? await axiosConfig.post(
              '?action=mobile-pos-save-damage',
              requestPayload,
              requestConfig,
          )
        : await axiosConfig.post('?action=mobile-pos-save-damage', requestPayload);
    return Array.isArray(res.data) ? res.data[0] : res.data; // { result, message, damage_id }
};

export const fetchPosDamageHistory = async (branchId: number) => {
    const res = await axiosConfig.get(
        `?action=mobile-pos-damage-history&branch_id=${branchId}`,
    );
    if (Array.isArray(res.data) && res.data.length === 0) {
        // Older deployments do not have the history action yet.
        return [];
    }
    const data = Array.isArray(res.data) ? res.data[0] : res.data;
    if (!data?.result || !Array.isArray(data.items)) {
        throw new Error(data?.message || 'Unable to load damage history.');
    }
    return data.items;
};

export const deletePosDamageItem = async (payload: {
    damage_id: number;
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-delete-damage', payload);
    return Array.isArray(res.data) ? res.data[0] : res.data; // { result, message }
};

export const approvePosDamageItem = async (payload: {
    damage_id: number;
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-approve-damage', payload);
    return Array.isArray(res.data) ? res.data[0] : res.data; // { result, message }
};

export const savePosOwnerRequisition = async (payload: {
    item_name: string;
    quantity: number;
    total_amount: number;
    branch_id: number;
    description: string;
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-save-owner-requisition', payload);
    return res.data; // { result, message, requisition_id }
};

export const fetchPosOwnerRequisitions = async (
    branchId: number,
    pendingPaymentIds: string[] = [],
) => {
    const query = branchId > 0
        ? `?action=mobile-pos-owner-requisitions&branch_id=${branchId}`
        : '?action=mobile-pos-owner-requisitions';
    const pendingQuery = pendingPaymentIds.length
        ? `&pending_payment_ids=${encodeURIComponent(JSON.stringify(pendingPaymentIds))}`
        : '';
    const res = await axiosConfig.get(`${query}${pendingQuery}`);
    if (!res.data?.result || !Array.isArray(res.data?.items)) {
        throw new Error(res.data?.message || 'Unable to load requisitions from server.');
    }
    return {
        items: res.data.items,
        appliedPaymentIds: Array.isArray(res.data.applied_payment_ids)
            ? res.data.applied_payment_ids.map(String)
            : [],
    };
};

export const deletePosOwnerRequisition = async (payload: {
    requisition_id: number;
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-delete-owner-requisition', payload);
    return res.data; // { result, message }
};

export const updatePosOwnerRequisitionStatus = async (payload: {
    requisition_id: number;
    status: string;
}) => {
    const res = await axiosConfig.post('?action=mobile-pos-update-owner-requisition-status', payload);
    return res.data; // { result, message }
};

export const updatePosOwnerRequisitionPayment = async (payload: {
    requisition_id: number;
    payment_id: string;
    payment_amount: number;
}) => {
    const res = await axiosConfig.post(
        '?action=mobile-pos-update-owner-requisition-payment',
        payload,
    );
    return res.data; // { result, message }
};
