#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { CloudwatchInvestigationDemoStack } from '../lib/stack';

const app = new cdk.App();
new CloudwatchInvestigationDemoStack(app, 'CloudwatchInvestigationDemoStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
