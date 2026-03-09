#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { NotesAppStack } from "./notes-stack.mjs";

const app = new cdk.App();
new NotesAppStack(app, "NotesAppStack", {
  env: {
    region: process.env.CDK_DEFAULT_REGION || "us-east-1",
  },
});
