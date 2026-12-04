import { useEffect, useState } from 'react';
import useSWR from 'swr';
import type { Export } from '../pages/api/getExportProgress';

interface ExportProgress {
    exports: Export[];
}

export const exportInProgress = (exports: Export[]): boolean =>
    exports.some((item) => !item.signedUrl && !item.exportFailed);

export const fetchExportProgress = async (): Promise<ExportProgress> => {
    const response = await fetch('/api/getExportProgress', { cache: 'no-store' });
    if (!response.ok || response.redirected) {
        throw new Error('Unable to check export progress');
    }
    const data: ExportProgress = await response.json();
    if (!Array.isArray(data.exports)) {
        throw new Error('Invalid export progress response');
    }
    return data;
};

const setStartedExportInUrl = (name?: string): void => {
    const url = new URL(window.location.href);
    if (name) {
        url.searchParams.set('exportStarted', name);
    } else {
        url.searchParams.delete('exportStarted');
    }
    window.history.replaceState(window.history.state, '', url.toString());
};

export const useExportProgress = () => {
    const [startingExport, setStartingExport] = useState<string>();
    const [startTimedOut, setStartTimedOut] = useState(false);
    const { data, error, mutate } = useSWR('/api/getExportProgress', fetchExportProgress, {
        revalidateOnFocus: true,
        focusThrottleInterval: 0,
        dedupingInterval: 0,
        shouldRetryOnError: false,
        onSuccess: (progress) => {
            if (startingExport && progress.exports.some((item) => item.name === startingExport)) {
                setStartingExport(undefined);
                setStartedExportInUrl();
            }
        },
    });

    const interval = startingExport || (data && exportInProgress(data.exports)) ? 3000 : 60000;

    useEffect(() => {
        const timer = window.setInterval(() => {
            void mutate();
        }, interval);
        return () => window.clearInterval(timer);
    }, [interval, mutate]);

    useEffect(() => {
        const name = new URL(window.location.href).searchParams.get('exportStarted');
        if (name && name !== 'true') {
            setStartingExport(name);
        }
    }, []);

    useEffect(() => {
        if (!startingExport) {
            return;
        }
        const timer = window.setTimeout(
            () => {
                setStartingExport(undefined);
                setStartTimedOut(true);
                setStartedExportInUrl();
            },
            30 * 60 * 1000,
        );
        return () => window.clearTimeout(timer);
    }, [startingExport]);

    const markStarting = (name: string): void => {
        setStartTimedOut(false);
        setStartedExportInUrl(name);
        setStartingExport(name);
    };

    const refreshBeforeExport = async (): Promise<boolean> => {
        const progress = await fetchExportProgress();
        await mutate(progress, { revalidate: false });
        return !startingExport && !exportInProgress(progress.exports);
    };

    return { data, error, startingExport, startTimedOut, markStarting, refreshBeforeExport };
};
