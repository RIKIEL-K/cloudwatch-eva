import { SQSEvent, SQSRecord } from 'aws-lambda';

interface MessagePayload {
  messageId: string;
  threshold: number;
  timestamp: string;
}

export const handler = async (event: SQSEvent): Promise<void> => {
  for (const record of event.Records) {
    await processMessage(record);
  }
};

async function processMessage(record: SQSRecord): Promise<void> {
  try {
    const payload: MessagePayload = JSON.parse(record.body);
    
    console.log('Processing message:', JSON.stringify(payload));
    
    // Intentionally throw error if threshold > 5
    if (payload.threshold > 5) {
      console.error(`Consumer validation failed: Threshold ${payload.threshold} exceeds consumer limit of 5`);
      throw new Error(`Threshold ${payload.threshold} exceeds consumer limit of 5`);
    }
    
    console.log(`Message processed successfully: ${payload.messageId}`);
  } catch (error) {
    console.error('Error processing message:', error);
    throw error; // Re-throw to trigger SQS retry mechanism
  }
}