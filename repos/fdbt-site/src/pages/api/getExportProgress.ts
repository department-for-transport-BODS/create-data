import difference from 'lodash/difference';
import orderBy from 'lodash/orderBy';
import { NextApiResponse } from 'next';
import { dateIsOverThirtyMinutesAgo, getAndValidateNoc, redirectToError } from '../../utils/apiUtils';
import { NextApiRequestWithSession } from '../../interfaces';
import {
    checkIfMetaDataExists,
    getExportMetaData,
    getNetexFileNames,
    getS3Exports,
    getS3FolderCount,
    retrieveExportZip,
} from '../../data/s3';
import { MATCHING_DATA_BUCKET_NAME, NETEX_BUCKET_NAME } from '../../constants';
import logger from '../../utils/logger';

export interface Export {
    name: string;
    numberOfFilesExpected: number;
    netexCount: number;
    exportFailed: boolean;
    failedValidationFilenames: string[];
    signedUrl?: string;
}

export const getAllExports = async (noc: string): Promise<Export[]> => {
    const exportNames = await getS3Exports(noc);

    const exportsWithMetadata: Array<{ export: Export; date?: Date }> = await Promise.all(
        exportNames.map(async (name) => {
            const prefix = `${noc}/exports/${name}/`;

            logger.info('', {
                context: 'api.getExportProgress',
                message: 'Getting counts for matching data and netex',
                exportName: name,
            });

            const matchingDataCount = await getS3FolderCount(MATCHING_DATA_BUCKET_NAME, prefix);
            const netexCount = await getS3FolderCount(NETEX_BUCKET_NAME, prefix);

            let numberOfFilesExpected = matchingDataCount;

            let metadata = undefined;
            const metaDataExists = await checkIfMetaDataExists(`${noc}/exports/${name}.json`);

            if (metaDataExists) {
                metadata = await getExportMetaData(`${noc}/exports/${name}.json`);
                numberOfFilesExpected = metadata.numberOfExpectedNetexFiles;
            }

            let exportFailed = false;
            let failedValidationFilenames: string[] = [];

            if (
                metadata &&
                dateIsOverThirtyMinutesAgo(new Date(metadata.date)) &&
                metadata.numberOfExpectedNetexFiles !== netexCount
            ) {
                exportFailed = true;
            }

            if (exportFailed) {
                const unvalidatedNetexFileNames = await getNetexFileNames(prefix, false);
                const validatedNetexFileNames = await getNetexFileNames(prefix, true);
                failedValidationFilenames = difference(unvalidatedNetexFileNames, validatedNetexFileNames);
            }

            const complete = matchingDataCount === netexCount;
            const signedUrl = complete ? await retrieveExportZip(noc, name) : undefined;

            return {
                export: { name, numberOfFilesExpected, netexCount, signedUrl, exportFailed, failedValidationFilenames },
                date: metadata ? new Date(metadata.date) : undefined,
            };
        }),
    );

    const exportsWithDates = exportsWithMetadata.filter((e) => e.date);
    const exportsWithoutDates = exportsWithMetadata.filter((e) => !e.date);

    return [...orderBy(exportsWithDates, ['date'], ['desc']), ...exportsWithoutDates].map((item) => item.export);
};

export default async (req: NextApiRequestWithSession, res: NextApiResponse): Promise<void> => {
    try {
        const noc = getAndValidateNoc(req, res);

        const exports = await getAllExports(noc);

        res.status(200).json({
            exports,
        });
    } catch (error) {
        redirectToError(res, 'There was a problem getting the export progress', 'api.getExportProgress', error);
    }
};
