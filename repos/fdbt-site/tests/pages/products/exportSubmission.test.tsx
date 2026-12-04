import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Exports from '../../../src/pages/products/exports';
import MultiOperatorProducts from '../../../src/pages/products/multiOperatorProductsExternal';
import SelectExports from '../../../src/pages/products/selectExports';
import SelectMultiOperatorExports from '../../../src/pages/products/selectMultiOperatorExports';
import { mockMultiOperatorExtProducts, mockOtherProducts } from '../../testData/mockData';

const mockRefreshBeforeExport = jest.fn();
const mockMarkStarting = jest.fn();
const mockFetchExportProgress = jest.fn();

jest.mock('next/router', () => ({
    useRouter: () => ({ pathname: '/products/exports' }),
}));

jest.mock('../../../src/utils/useExportProgress', () => ({
    useExportProgress: () => ({
        refreshBeforeExport: mockRefreshBeforeExport,
        markStarting: mockMarkStarting,
    }),
    fetchExportProgress: () => mockFetchExportProgress(),
    exportInProgress: (exports: { signedUrl?: string; exportFailed: boolean }[]) =>
        exports.some((item) => !item.signedUrl && !item.exportFailed),
}));

describe('export submission', () => {
    const originalFetch = global.fetch;

    beforeEach(() => {
        jest.clearAllMocks();
        mockRefreshBeforeExport.mockResolvedValue(true);
        mockFetchExportProgress.mockResolvedValue({ exports: [] });
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
    });

    it('checks status before starting an export and tracks the accepted export name', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            redirected: false,
            headers: new Headers({ 'X-Export-Name': 'TEST%20NOC_2026_12_04' }),
        });
        render(<Exports csrf="token" operatorHasProducts />);
        fireEvent.click(screen.getByRole('button', { name: 'Export all fares' }));

        await waitFor(() => expect(mockMarkStarting).toHaveBeenCalledWith('TEST NOC_2026_12_04'));
        expect(mockRefreshBeforeExport).toHaveBeenCalledTimes(1);
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/exports?_csrf=token'), {
            method: 'POST',
        });
        expect(screen.getByText('We are preparing your export')).toBeTruthy();
    });

    it('does not start an export when the refreshed status is active or cannot be checked', async () => {
        global.fetch = jest.fn();
        mockRefreshBeforeExport.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('network error'));
        render(<Exports csrf="token" operatorHasProducts />);
        const button = screen.getByRole('button', { name: 'Export all fares' });

        fireEvent.click(button);
        expect(await screen.findByText(/A new export cannot be started/)).toBeTruthy();
        fireEvent.click(button);
        expect(await screen.findByText(/problem checking export progress/)).toBeTruthy();
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('warns when the start request fails after submission', async () => {
        global.fetch = jest.fn().mockRejectedValue(new Error('network error'));
        render(<Exports csrf="token" operatorHasProducts />);
        fireEvent.click(screen.getByRole('button', { name: 'Export all fares' }));
        expect(await screen.findByText(/export may have started/)).toBeTruthy();
        expect(mockMarkStarting).not.toHaveBeenCalled();
    });

    it('checks status before submitting an external multi-operator export', async () => {
        const submit = jest.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
        render(<MultiOperatorProducts csrfToken="" ownedProducts={[]} sharedProducts={[]} />);
        mockRefreshBeforeExport.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        const button = screen.getByRole('button', { name: 'Export all products' });
        fireEvent.click(button);
        expect(await screen.findByText(/A new export cannot be started/)).toBeTruthy();
        expect(submit).not.toHaveBeenCalled();
        fireEvent.click(button);
        await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    });

    it.each([
        [
            'standard',
            <SelectExports key="standard" csrf="" productsToDisplay={mockOtherProducts} servicesToDisplay={[]} />,
        ],
        [
            'multi-operator',
            <SelectMultiOperatorExports key="multi" csrf="" productsToDisplay={mockMultiOperatorExtProducts} />,
        ],
    ])('refreshes status before submitting selected %s products', async (_name, page) => {
        const submit = jest.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
        const { container } = render(page);
        fireEvent.click(container.querySelector('#select-all') as HTMLButtonElement);
        const form = container.querySelector('form[action^="/api/selectExports"]');
        expect(form).not.toBeNull();
        fireEvent.submit(form as HTMLFormElement);
        await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
        expect(mockFetchExportProgress).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            'standard',
            <SelectExports key="standard" csrf="" productsToDisplay={mockOtherProducts} servicesToDisplay={[]} />,
        ],
        [
            'multi-operator',
            <SelectMultiOperatorExports key="multi" csrf="" productsToDisplay={mockMultiOperatorExtProducts} />,
        ],
    ])('blocks selected %s products if another export is active', async (_name, page) => {
        mockFetchExportProgress.mockResolvedValue({ exports: [{ exportFailed: false }] });
        const submit = jest.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
        const { container } = render(page);
        const form = container.querySelector('form[action^="/api/selectExports"]');
        expect(form).not.toBeNull();
        fireEvent.submit(form as HTMLFormElement);
        expect(await screen.findByText(/A new export cannot be started/)).toBeTruthy();
        expect(submit).not.toHaveBeenCalled();
    });
});
