import { getAllExports } from '../../../src/pages/api/getExportProgress';
import * as s3 from '../../../src/data/s3';

jest.mock('../../../src/data/s3');

const mockS3 = s3 as jest.Mocked<typeof s3>;

describe('getExportProgress', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getAllExports', () => {
        it('should sort exports by creation timestamp in descending order (newest first)', async () => {
            const noc = 'TEST';

            mockS3.getS3Exports.mockResolvedValueOnce(['export1', 'export2', 'export3']);
            mockS3.getS3FolderCount.mockResolvedValue(1);
            mockS3.checkIfMetaDataExists.mockResolvedValue(true);

            mockS3.getExportMetaData.mockImplementation((key: string) => {
                if (key.includes('export1')) {
                    return Promise.resolve({
                        date: '2026-12-10T10:00:00Z',
                        numberOfExpectedNetexFiles: 1,
                    });
                }
                if (key.includes('export2')) {
                    return Promise.resolve({
                        date: '2026-12-11T10:00:00Z',
                        numberOfExpectedNetexFiles: 1,
                    });
                }
                if (key.includes('export3')) {
                    return Promise.resolve({
                        date: '2026-12-09T10:00:00Z',
                        numberOfExpectedNetexFiles: 1,
                    });
                }
                throw new Error('Unknown export');
            });

            const result = await getAllExports(noc);

            expect(result).toHaveLength(3);
            expect(result[0].name).toBe('export2');
            expect(result[1].name).toBe('export1');
            expect(result[2].name).toBe('export3');
        });

        it('should push exports without metadata to the back of the queue', async () => {
            const noc = 'TEST';

            mockS3.getS3Exports.mockResolvedValueOnce(['export_with_metadata', 'export_without_metadata']);
            mockS3.getS3FolderCount.mockResolvedValue(1);

            mockS3.checkIfMetaDataExists.mockImplementation((key: string) => {
                return Promise.resolve(key.includes('with_metadata'));
            });

            mockS3.getExportMetaData.mockImplementation((key: string) => {
                if (key.includes('with_metadata')) {
                    return Promise.resolve({
                        date: '2026-12-11T10:00:00Z',
                        numberOfExpectedNetexFiles: 1,
                    });
                }
                throw new Error('Should not call getExportMetaData for export without metadata');
            });

            const result = await getAllExports(noc);

            expect(result).toHaveLength(2);
            expect(result[0].name).toBe('export_with_metadata');
            expect(result[1].name).toBe('export_without_metadata');
        });

        it('should return Export objects with correct structure', async () => {
            const noc = 'TEST';

            mockS3.getS3Exports.mockResolvedValueOnce(['export1']);
            mockS3.getS3FolderCount.mockResolvedValue(1);
            mockS3.checkIfMetaDataExists.mockResolvedValue(true);
            mockS3.getExportMetaData.mockResolvedValueOnce({
                date: '2026-12-11T10:00:00Z',
                numberOfExpectedNetexFiles: 1,
            });

            const result = await getAllExports(noc);

            expect(result).toHaveLength(1);
            expect(result[0]).toHaveProperty('name', 'export1');
            expect(result[0]).toHaveProperty('numberOfFilesExpected', 1);
            expect(result[0]).toHaveProperty('netexCount', 1);
            expect(result[0]).toHaveProperty('exportFailed', false);
            expect(result[0]).toHaveProperty('failedValidationFilenames');
        });
    });
});
