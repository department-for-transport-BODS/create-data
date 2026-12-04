import { S3Event } from 'aws-lambda';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import nodemailer from 'nodemailer';
import Mail from 'nodemailer/lib/mailer';

import * as testData from './testData/testData';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { createMailTransporter, netexEmailerHandler, redactEmailAddress } from './handler';
import * as s3 from '../data/s3';
import { periodGeoZoneTicket } from '../test-data/matchingData';

jest.mock('aws-sdk');

describe('netexEmailer SES emailer', () => {
    const mockMailTransporter = jest.fn();
    const originalCreateMailTransporter = createMailTransporter;

    const mockFetchDataFromS3Spy = jest.spyOn(s3, 'fetchDataFromS3');
    const mockGetNetexFileFromS3 = jest.spyOn(s3, 'getFileFromS3');

    beforeEach(() => {
        mockFetchDataFromS3Spy.mockImplementation(() => Promise.resolve(periodGeoZoneTicket));
        mockGetNetexFileFromS3.mockImplementation(() => Promise.resolve('Body: testData.testNetexFromS3'));

        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        (createMailTransporter as {}) = jest.fn().mockImplementation(() => {
            return {
                sendMail: mockMailTransporter,
            };
        });

        mockMailTransporter.mockImplementation(() => {
            return nodemailer.createTransport({
                streamTransport: true,
                newline: 'unix',
                buffer: true,
            });
        });
    });

    afterEach(() => {
        mockMailTransporter.mockReset();
        (createMailTransporter as {}) = originalCreateMailTransporter;
    });

    it('sending enabled, sends an email', async () => {
        process.env.EMAIL_SENDING_ENABLED = 'true';

        const key = 'NameOfNetexFile.xml';
        const event: S3Event = testData.testS3Event('thisIsMyBucket', key);

        await netexEmailerHandler(event);

        expect(mockMailTransporter).toBeCalledTimes(1);
    });

    it('sending disabled, no email sent', async () => {
        process.env.EMAIL_SENDING_ENABLED = 'false';

        const key = 'NameOfNetexFile.xml';
        const event: S3Event = testData.testS3Event('thisIsMyBucket', key);

        await netexEmailerHandler(event);

        expect(mockMailTransporter).toBeCalledTimes(0);
    });
});

describe('SESv2 transport', () => {
    it('sends a NeTEx attachment using SESv2', async () => {
        const send = jest
            .spyOn(SESv2Client.prototype, 'send')
            // The spy types select the callback overload; Nodemailer uses the promise overload.
            // eslint-disable-next-line @typescript-eslint/no-misused-promises
            .mockImplementation(() => Promise.resolve({ MessageId: 'message-id', $metadata: {} }));
        try {
            await createMailTransporter().sendMail({
                from: 'sender@example.com',
                to: 'recipient@example.com',
                subject: 'NeTEx created',
                text: 'Your file',
                attachments: [{ filename: 'fare.xml', content: '<fare />' }],
            });

            expect(send).toHaveBeenCalledTimes(1);
            const command = send.mock.calls[0][0];
            expect(command).toBeInstanceOf(SendEmailCommand);
            const { input } = command as SendEmailCommand;
            expect(input.FromEmailAddress).toBe('sender@example.com');
            expect(input.Destination?.ToAddresses).toEqual(['recipient@example.com']);
            expect(Buffer.from(input.Content?.Raw?.Data || []).toString()).toContain('filename=fare.xml');
        } finally {
            send.mockRestore();
        }
    });
});

describe('redactEmailAddress', () => {
    it('email as string', () => {
        const given = 'test@example.com';
        const expected = '*****@example.com';
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('email as Address', () => {
        const given: Mail.Address = { name: 'test', address: 'test@example.com' };
        const expected = '*****@example.com';
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('emails as list of strings', () => {
        const given: string[] = ['test@example.com'];
        const expected: string[] = ['*****@example.com'];
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('emails as list of Address', () => {
        const given: Mail.Address[] = [{ name: 'test', address: 'test@example.com' }];
        const expected: string[] = ['*****@example.com'];
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('emails as list of multiple strings', () => {
        const given: string[] = ['test@example.com', 'test2@example2.com'];
        const expected: string[] = ['*****@example.com', '*****@example2.com'];
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('emails as list of multiple Address', () => {
        const given: Mail.Address[] = [
            { name: 'test', address: 'test@example.com' },
            { name: 'test2', address: 'test2@example2.com' },
        ];
        const expected: string[] = ['*****@example.com', '*****@example2.com'];
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('email as bad input', () => {
        const given: string = (1 as unknown) as string;
        const expected = '*****@*****.***';
        expect(redactEmailAddress(given)).toEqual(expected);
    });
    it('redacts nested lists and addresses without an email', () => {
        expect(redactEmailAddress([['user@example.com'], { name: 'Unknown' }])).toEqual([
            '*****@example.com',
            '*****@*****.***',
        ]);
    });
});
