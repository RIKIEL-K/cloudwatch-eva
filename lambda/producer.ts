import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

const sqsClient = new SQSClient({});
const QUEUE_URL = process.env.QUEUE_URL!;
const DLQ_URL = process.env.DLQ_URL!;

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    // Generate random threshold between 1-10
    const threshold = Math.floor(Math.random() * 10) + 1;
    const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    
    const payload = {
      messageId,
      threshold,
      timestamp: new Date().toISOString(),
      source: 'producer'
    };

    console.log('Processing message:', JSON.stringify(payload));

    // Producer fails if threshold > 8
    if (threshold > 8) {
      console.error(`Producer validation failed: Threshold ${threshold} exceeds producer limit of 8`);
      
      // Send failed message directly to DLQ
      await sqsClient.send(new SendMessageCommand({
        QueueUrl: DLQ_URL,
        MessageBody: JSON.stringify({
          ...payload,
          failureReason: 'Producer validation failed',
          failureStage: 'producer',
          errorMessage: `Threshold ${threshold} exceeds producer limit of 8`
        })
      }));

      console.log(`Message sent to DLQ: ${messageId}`);

      return {
        statusCode: 500,
        body: JSON.stringify({
          message: 'Producer validation failed',
          payload,
          error: `Threshold ${threshold} exceeds producer limit of 8`
        })
      };
    }

    // Send to main queue if threshold <= 8
    console.log('Sending message to main queue:', JSON.stringify(payload));

    await sqsClient.send(new SendMessageCommand({
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify(payload)
    }));

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: 'Message sent successfully',
        payload
      })
    };
  } catch (error) {
    console.error('Error processing message:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        message: 'Failed to process message',
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    };
  }
};