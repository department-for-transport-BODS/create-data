import { NextApiResponse } from 'next';
import exports from '../../../src/pages/api/exports';
import * as exportUtils from '../../../src/utils/apiUtils/export';
import { NextApiRequestWithSession } from '../../../src/interfaces';
import * as aurora from '../../../src/data/auroradb';
import { getMockRequestAndResponse } from '../../testData/mockData';
import { DbProduct } from '../../../src/interfaces/dbTypes';
import * as index from '../../../src/utils/apiUtils';
jest.mock('../../../src/data/s3');

const mockProducts: DbProduct[] = [
    {
        id: 1,
        nocCode: 'TEST',
        lineId: '231yevgy',
        fareType: 'single',
        matchingJsonLink: '/matching/json/link/1',
        startDate: '01/02/2022',
        incomplete: false,
    },
    {
        id: 2,
        nocCode: 'TEST',
        lineId: 'refg4q3g43',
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
        incomplete: false,
    },
    {
        id: 4,
        nocCode: 'TEST',
        lineId: 'q34t4tq234',
        fareType: 'multiOperatorExt',
        matchingJsonLink: '/matching/json/link/4',
        startDate: '01/02/2022',
        endDate: '01/02/2023',
        incomplete: false,
    },
];

describe('exportHandler', () => {
    const triggerExportSpy = jest.spyOn(exportUtils, 'triggerExport').mockResolvedValue();
    const getAllProductsByNocSpy = jest.spyOn(aurora, 'getAllProductsByNoc');
    const noc = 'testNoc';
    jest.spyOn(index, 'getAndValidateNoc').mockReturnValue(noc);

    it('should trigger an export of all products excluding multi-operator external products', async () => {
        getAllProductsByNocSpy.mockResolvedValue(mockProducts);

        const { req, res } = getMockRequestAndResponse({
            body: {},
        });
        const setHeader = jest.fn();

        await exports(
            req as NextApiRequestWithSession,
            { ...res, setHeader, status: jest.fn().mockReturnThis(), send: jest.fn() } as NextApiResponse,
        );

        expect(triggerExportSpy).toHaveBeenCalledWith({
            noc,
            paths: ['/matching/json/link/1', '/matching/json/link/2'],
            exportPrefix: expect.any(String),
        });
        expect(setHeader).toHaveBeenCalledWith('X-Export-Name', triggerExportSpy.mock.calls[0][0].exportPrefix);
    });

    it('uses a different export name for simultaneous requests in the same millisecond', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2026-12-10T10:50:00Z'));
        try {
            triggerExportSpy.mockClear();
            getAllProductsByNocSpy.mockResolvedValue(mockProducts);
            const createResponse = () => ({
                ...getMockRequestAndResponse().res,
                setHeader: jest.fn(),
                status: jest.fn().mockReturnThis(),
                send: jest.fn(),
            });
            const first = getMockRequestAndResponse();
            const second = getMockRequestAndResponse();
            const firstResponse = createResponse();
            const secondResponse = createResponse();
            await Promise.all([exports(first.req, firstResponse), exports(second.req, secondResponse)]);
            const [firstName, secondName] = triggerExportSpy.mock.calls.map(([params]) => params.exportPrefix);
            expect(firstName).toMatch(/^testNoc_2026_12_10_1796899800000_[0-9a-f-]{36}$/);
            expect(secondName).toMatch(/^testNoc_2026_12_10_1796899800000_[0-9a-f-]{36}$/);
            expect(firstName).not.toEqual(secondName);
            expect(firstResponse.setHeader).toHaveBeenCalledWith('X-Export-Name', firstName);
            expect(secondResponse.setHeader).toHaveBeenCalledWith('X-Export-Name', secondName);
        } finally {
            jest.useRealTimers();
        }
    });
});
