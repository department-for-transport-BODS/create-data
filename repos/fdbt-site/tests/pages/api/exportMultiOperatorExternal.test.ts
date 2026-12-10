import { NextApiResponse } from 'next';
import exportMultiOperatorExternal from '../../../src/pages/api/exportMultiOperatorExternal';
import * as exportUtils from '../../../src/utils/apiUtils/export';
import { NextApiRequestWithSession } from '../../../src/interfaces';
import * as aurora from '../../../src/data/auroradb';
import { getMockRequestAndResponse } from '../../testData/mockData';
import { DbProduct } from '../../../src/interfaces/dbTypes';
import * as apiUtils from '../../../src/utils/apiUtils';
jest.mock('../../../src/data/s3');

const mockProducts: DbProduct[] = [
    {
        id: 1,
        nocCode: 'TEST',
        lineId: 'multiOperatorExt',
        fareType: 'single',
        matchingJsonLink: '/matching/json/link/1',
        startDate: '01/02/2022',
        incomplete: false,
    },
    {
        id: 2,
        nocCode: 'TEST',
        lineId: 'multiOperatorExt',
        fareType: 'single',
        matchingJsonLink: '/matching/json/link/2',
        startDate: '01/02/2022',
        incomplete: false,
    },
    {
        id: 3,
        nocCode: 'TEST',
        lineId: 'q34t4tq234',
        fareType: 'multiOperatorExt',
        matchingJsonLink: '/matching/json/link/3',
        startDate: '01/02/2022',
        endDate: '01/02/2023',
        incomplete: false,
    },
];

describe('exportMultiOperatorExternal', () => {
    const triggerExportSpy = jest.spyOn(exportUtils, 'triggerExport').mockResolvedValue();
    const getMultiOperatorExternalProductsByNocSpy = jest.spyOn(aurora, 'getMultiOperatorExternalProductsByNoc');
    const noc = 'testNoc';
    jest.spyOn(apiUtils, 'getAndValidateNoc').mockReturnValue(noc);
    const redirectToSpy = jest.spyOn(apiUtils, 'redirectTo');

    it('should trigger an export of all valid multi-operator external products', async () => {
        getMultiOperatorExternalProductsByNocSpy.mockResolvedValue(mockProducts);

        const { req, res } = getMockRequestAndResponse({
            body: {},
        });

        await exportMultiOperatorExternal(req as NextApiRequestWithSession, res as NextApiResponse);

        expect(triggerExportSpy).toHaveBeenCalledWith({
            noc,
            paths: ['/matching/json/link/1', '/matching/json/link/2'],
            exportPrefix: expect.stringMatching(/MULTIOPERATOR/),
        });
        expect(redirectToSpy).toHaveBeenCalledWith(
            res,
            expect.stringMatching(/^\/products\/exports\?exportStarted=testNoc_MULTIOPERATOR_/),
        );
    });

    it('gives simultaneous multi-operator exports distinct names', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2026-12-10T10:50:00Z'));
        try {
            triggerExportSpy.mockClear();
            getMultiOperatorExternalProductsByNocSpy.mockResolvedValue(mockProducts);
            const first = getMockRequestAndResponse();
            const second = getMockRequestAndResponse();
            await Promise.all([
                exportMultiOperatorExternal(first.req, first.res),
                exportMultiOperatorExternal(second.req, second.res),
            ]);
            const [firstName, secondName] = triggerExportSpy.mock.calls.map(([params]) => params.exportPrefix);
            expect(firstName).toMatch(/^testNoc_MULTIOPERATOR_2026_12_10_1796899800000_[0-9a-f-]{36}$/);
            expect(secondName).toMatch(/^testNoc_MULTIOPERATOR_2026_12_10_1796899800000_[0-9a-f-]{36}$/);
            expect(firstName).not.toEqual(secondName);
            expect(redirectToSpy).toHaveBeenCalledWith(first.res, `/products/exports?exportStarted=${firstName}`);
            expect(redirectToSpy).toHaveBeenCalledWith(second.res, `/products/exports?exportStarted=${secondName}`);
        } finally {
            jest.useRealTimers();
        }
    });
});
