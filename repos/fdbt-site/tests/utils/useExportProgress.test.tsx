import { PropsWithChildren } from 'react';
import { act, renderHook } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { useExportProgress } from '../../src/utils/useExportProgress';

const active = {
    name: 'new-export',
    numberOfFilesExpected: 2,
    netexCount: 1,
    exportFailed: false,
    failedValidationFilenames: [],
};
const complete = { ...active, netexCount: 2, signedUrl: 'https://example.com/export.zip' };

describe('useExportProgress', () => {
    const originalFetch = global.fetch;
    let response: { exports: (typeof active | typeof complete)[] };
    let fail: boolean;
    let fetchMock: jest.Mock;

    beforeEach(() => {
        jest.useFakeTimers();
        window.history.replaceState({}, '', '/products/exports');
        response = { exports: [] };
        fail = false;
        fetchMock = jest.fn(async () => {
            if (fail) {
                throw new Error('network error');
            }
            return { ok: true, redirected: false, json: async () => response };
        });
        global.fetch = fetchMock;
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
        global.fetch = originalFetch;
    });

    const renderProgress = async () => {
        const wrapper = ({ children }: PropsWithChildren) => (
            <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
        );
        const hook = renderHook(() => useExportProgress(), { wrapper });
        await act(async () => {});
        return hook;
    };

    const advance = async (ms: number) => {
        await act(async () => {
            await jest.advanceTimersByTimeAsync(ms);
        });
    };

    it('polls idle exports every 60 seconds and switches to 3 seconds during generation and zipping', async () => {
        const hook = await renderProgress();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await advance(59000);
        expect(fetchMock).toHaveBeenCalledTimes(1);

        response = { exports: [active] };
        await advance(1000);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        await advance(3000);
        expect(fetchMock).toHaveBeenCalledTimes(3);

        response = { exports: [{ ...active, netexCount: 2 }] };
        await advance(3000);
        expect(fetchMock).toHaveBeenCalledTimes(4);
        response = { exports: [complete] };
        await advance(3000);
        expect(fetchMock).toHaveBeenCalledTimes(5);
        await advance(59000);
        expect(fetchMock).toHaveBeenCalledTimes(5);
        hook.unmount();
    });

    it('keeps polling for the specific accepted export until it appears, then follows its status', async () => {
        window.history.replaceState({}, '', '/products/exports?exportStarted=new-export');
        const hook = await renderProgress();
        expect(hook.result.current.startingExport).toBe('new-export');
        response = { exports: [{ ...complete, name: 'older-export' }] };
        await advance(3000);
        expect(hook.result.current.startingExport).toBe('new-export');

        response = { exports: [active] };
        await advance(3000);
        expect(hook.result.current.startingExport).toBeUndefined();
        expect(window.location.search).not.toContain('exportStarted');
        await advance(3000);
        expect(fetchMock).toHaveBeenCalledTimes(4);
        hook.unmount();
    });

    it('does not mistake a cached export with the same name for the newly accepted export', async () => {
        window.history.replaceState({}, '', '/products/exports?exportStarted=new-export');
        fetchMock.mockImplementation(() => new Promise(() => {}));
        const wrapper = ({ children }: PropsWithChildren) => (
            <SWRConfig
                value={{
                    provider: () => new Map(),
                    fallback: { '/api/getExportProgress': { exports: [complete] } },
                }}
            >
                {children}
            </SWRConfig>
        );
        const hook = renderHook(() => useExportProgress(), { wrapper });
        await act(async () => {});
        expect(hook.result.current.startingExport).toBe('new-export');
        hook.unmount();
    });

    it('retains the last active status and retries after a request error', async () => {
        response = { exports: [active] };
        const hook = await renderProgress();
        fail = true;
        await advance(3000);
        expect(hook.result.current.error).toBeDefined();
        expect(hook.result.current.data?.exports).toEqual([active]);
        fail = false;
        response = { exports: [complete] };
        await advance(3000);
        expect(hook.result.current.error).toBeUndefined();
        expect(hook.result.current.data?.exports).toEqual([complete]);
        hook.unmount();
    });

    it.each([
        ['failed', { exports: [{ ...active, exportFailed: true }] }],
        ['cancelled', { exports: [] }],
    ])('returns to idle polling when an export is %s', async (_status, finished) => {
        response = { exports: [active] };
        const hook = await renderProgress();
        response = finished;
        await advance(3000);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        await advance(59000);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        await advance(1000);
        expect(fetchMock).toHaveBeenCalledTimes(3);
        hook.unmount();
    });

    it('checks fresh status before allowing an export', async () => {
        const hook = await renderProgress();
        response = { exports: [active] };
        let allowed = true;
        await act(async () => {
            allowed = await hook.result.current.refreshBeforeExport();
        });
        expect(allowed).toBe(false);
        expect(hook.result.current.data?.exports).toEqual([active]);
        fail = true;
        await expect(hook.result.current.refreshBeforeExport()).rejects.toThrow('network error');
        hook.unmount();
    });

    it('refreshes status when the tab regains focus', async () => {
        const hook = await renderProgress();
        response = { exports: [active] };
        await act(async () => {
            await jest.advanceTimersByTimeAsync(1);
            window.dispatchEvent(new Event('focus'));
            await jest.advanceTimersByTimeAsync(10);
        });
        expect(hook.result.current.data?.exports).toEqual([active]);
        hook.unmount();
    });
});
