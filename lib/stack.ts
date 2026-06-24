import * as cdk from 'aws-cdk-lib';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cloudwatch_actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as logs from 'aws-cdk-lib/aws-logs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';

export class CloudwatchInvestigationDemoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Dead Letter Queue
    const dlq = new sqs.Queue(this, 'DLQ', {
      queueName: 'cloudwatch-investigation-dlq',
      retentionPeriod: cdk.Duration.days(14)
    });

    // Main SQS Queue with DLQ
    const queue = new sqs.Queue(this, 'MainQueue', {
      queueName: 'cloudwatch-investigation-queue',
      visibilityTimeout: cdk.Duration.seconds(30),
      deadLetterQueue: {
        queue: dlq,
        maxReceiveCount: 1 // Send to DLQ after 1 failed attempt
      }
    });

    // Producer Lambda Function
    const producerFunction = new NodejsFunction(this, 'ProducerFunction', {
      functionName: 'cloudwatch-investigation-producer',
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'handler',
      entry: 'lambda/producer.ts',
      timeout: cdk.Duration.seconds(10),
      environment: {
        QUEUE_URL: queue.queueUrl,
        DLQ_URL: dlq.queueUrl
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
      tracing: lambda.Tracing.ACTIVE // Enable X-Ray tracing
    });

    // Grant producer permission to send messages to queue and DLQ
    queue.grantSendMessages(producerFunction);
    dlq.grantSendMessages(producerFunction);

    // Consumer Lambda Function
    const consumerFunction = new NodejsFunction(this, 'ConsumerFunction', {
      functionName: 'cloudwatch-investigation-consumer',
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'handler',
      entry: 'lambda/consumer.ts',
      timeout: cdk.Duration.seconds(10),
      logRetention: logs.RetentionDays.ONE_WEEK,
      tracing: lambda.Tracing.ACTIVE // Enable X-Ray tracing
    });

    // Add SQS as event source for consumer
    consumerFunction.addEventSource(new lambdaEventSources.SqsEventSource(queue, {
      batchSize: 1
    }));

    // API Gateway
    const api = new apigateway.RestApi(this, 'InvestigationDemoApi', {
      restApiName: 'CloudWatch Investigation Demo API',
      description: 'API for CloudWatch Investigation Demo',
      deployOptions: {
        stageName: 'prod',
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
        dataTraceEnabled: true,
        tracingEnabled: true // Enable X-Ray tracing for API Gateway
      }
    });

    // API Gateway integration with Producer Lambda
    const producerIntegration = new apigateway.LambdaIntegration(producerFunction);
    api.root.addMethod('POST', producerIntegration);

    // SNS Topic for Alarms
    const alarmTopic = new sns.Topic(this, 'AlarmTopic', {
      topicName: 'cloudwatch-investigation-alarms',
      displayName: 'CloudWatch Investigation Alarms'
    });

    // CloudWatch Alarm on DLQ Messages
    const dlqAlarm = new cloudwatch.Alarm(this, 'DemoDLQAlarm', {
      alarmName: 'cloudwatch-investigation-dlq-messages',
      alarmDescription: 'Alarm when messages are visible in DLQ',
      metric: dlq.metricApproximateNumberOfMessagesVisible({
        period: cdk.Duration.minutes(1),
        statistic: 'Average'
      }),
      threshold: 0,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING
    });

    // Add SNS action to alarm
    dlqAlarm.addAlarmAction(new cloudwatch_actions.SnsAction(alarmTopic));
  }
}