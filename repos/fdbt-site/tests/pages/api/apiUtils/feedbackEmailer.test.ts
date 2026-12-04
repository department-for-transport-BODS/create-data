import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { buildFeedbackContent, createMailTransporter } from '../../../../src/utils/apiUtils/feedbackEmailer';
import { Feedback } from '../../../../src/interfaces';
import {
    contactFeedbackQuestion,
    solveFeedbackQuestion,
    hearAboutUsFeedbackQuestion,
    generalFeedbackQuestion,
} from '../../../../src/constants';

describe('feedbackEmailer', () => {
    afterEach(() => {
        jest.resetAllMocks();
    });

    describe('buildFeedbackContent', () => {
        it('should take a full array of feedback and sort it into a readible string', () => {
            const feedback: Feedback[] = [
                {
                    question: contactFeedbackQuestion,
                    answer: 'Yes',
                },
                {
                    question: solveFeedbackQuestion,
                    answer: 'Yes',
                },
                {
                    question: hearAboutUsFeedbackQuestion,
                    answer: 'From a colleague',
                },
                {
                    question: generalFeedbackQuestion,
                    answer: 'Make the text bigger and a different colour like purple.',
                },
            ];
            const expected =
                'Question: Did you contact us for assistance at any point?\n' +
                'Answer: Yes\n' +
                'Question: Did we solve your problem?\n' +
                'Answer: Yes\n' +
                'Question: How did you hear about our service?\n' +
                'Answer: From a colleague\n' +
                'Question: Please let us know any feedback or suggestions for improvements you may have\n' +
                'Answer: Make the text bigger and a different colour like purple.';
            expect(buildFeedbackContent(feedback)).toBe(expected);
        });

        it('sends feedback to SESv2 with the intended recipients', async () => {
            const send = jest.spyOn(SESv2Client.prototype, 'send').mockImplementation(async () => ({
                MessageId: 'message-id',
                $metadata: {},
            }));
            try {
                await createMailTransporter().sendMail({
                    from: 'sender@example.com',
                    to: 'recipient@example.com',
                    cc: 'submitter@example.com',
                    subject: 'Feedback',
                    text: 'Feedback content',
                });

                expect(send).toHaveBeenCalledTimes(1);
                const command = send.mock.calls[0][0];
                expect(command).toBeInstanceOf(SendEmailCommand);
                const { input } = command as SendEmailCommand;
                expect(input.FromEmailAddress).toBe('sender@example.com');
                expect(input.Destination?.ToAddresses).toEqual(['recipient@example.com', 'submitter@example.com']);
                expect(Buffer.from(input.Content?.Raw?.Data || []).toString()).toContain('Feedback content');
            } finally {
                send.mockRestore();
            }
        });
    });
});
