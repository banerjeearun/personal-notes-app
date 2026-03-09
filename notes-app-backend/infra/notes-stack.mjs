// backend/infra/notes-stack.mjs
// AWS CDK v2 stack — defines DynamoDB + Lambda + API Gateway + S3/CloudFront

import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";

export class NotesAppStack extends cdk.Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ── DynamoDB Table ──────────────────────────────────────────
    const table = new dynamodb.Table(this, "PersonalNotes", {
      tableName: "PersonalNotes",
      partitionKey: { name: "id", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ── Lambda Function ─────────────────────────────────────────
    const notesLambda = new lambda.Function(this, "NotesHandler", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "notes.handler",
      code: lambda.Code.fromAsset("../lambda"),
      environment: {
        NOTES_TABLE: table.tableName,
      },
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });
    table.grantReadWriteData(notesLambda);

    // ── API Gateway ─────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "NotesApi", {
      restApiName: "PersonalNotesAPI",
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ["Content-Type"],
      },
    });

    const notesResource = api.root.addResource("notes");
    const noteIdResource = notesResource.addResource("{id}");
    const integration = new apigateway.LambdaIntegration(notesLambda);

    notesResource.addMethod("GET", integration);
    notesResource.addMethod("POST", integration);
    noteIdResource.addMethod("GET", integration);
    noteIdResource.addMethod("PUT", integration);
    noteIdResource.addMethod("DELETE", integration);

    // ── S3 Bucket for Frontend ──────────────────────────────────
    const siteBucket = new s3.Bucket(this, "NotesSiteBucket", {
      websiteIndexDocument: "index.html",
      publicReadAccess: true,
      blockPublicAccess: new s3.BlockPublicAccess({ blockPublicPolicy: false, blockPublicAcls: false, ignorePublicAcls: false, restrictPublicBuckets: false }),
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // ── CloudFront Distribution ─────────────────────────────────
    const distribution = new cloudfront.Distribution(this, "NotesCDN", {
      defaultBehavior: {
        origin: new origins.S3StaticWebsiteOrigin(siteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: "index.html",
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
        },
      ],
    });

    // ── Deploy Frontend to S3 ───────────────────────────────────
    new s3deploy.BucketDeployment(this, "DeploySite", {
      sources: [s3deploy.Source.asset("../../notes-app-frontend/build")],
      destinationBucket: siteBucket,
      distribution,
      distributionPaths: ["/*"],
    });

    // ── Outputs ─────────────────────────────────────────────────
    new cdk.CfnOutput(this, "ApiUrl", { value: api.url });
    new cdk.CfnOutput(this, "SiteUrl", {
      value: `https://${distribution.distributionDomainName}`,
    });
    new cdk.CfnOutput(this, "BucketName", { value: siteBucket.bucketName });
  }
}
