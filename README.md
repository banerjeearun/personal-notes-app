# Transcript

A note-taking web app I built with React and a fully serverless AWS backend. You can write notes, tag them, color-code them by mood, and search through everything instantly.

**Live demo:** https://d2uf3a88g4xh8i.cloudfront.net

## How it works

The frontend is a React single-page app hosted on S3 behind CloudFront. When you create or edit a note, it hits a REST API (API Gateway → Lambda) that stores everything in DynamoDB. No servers to manage — the whole thing scales to zero when nobody's using it.

```
CloudFront → S3 (React app)
                              API Gateway → Lambda → DynamoDB
```

## What it does

- Write notes with a title and body
- Tag notes and search across titles, content, and tags
- Pick a "mood" color for each note (Ember, Ocean, Sage, Orchid, Rose, Honey)
- Auto-saves as you type (debounced at 400ms so it doesn't spam the API)
- Word and character counts
- Delete confirmation so you don't accidentally nuke something

## Repo layout

```
notes-app-frontend/
  src/App.jsx              ← the entire UI lives here

notes-app-backend/
  lambda/notes.mjs         ← single Lambda handling all CRUD routes
  infra/notes-stack.mjs    ← CDK stack that defines all AWS resources
  infra/app.mjs            ← CDK entry point
  package.json

PersonalNotesApp_Documentation.pdf   ← full write-up (design choices, dev log, etc.)
```

## Running it yourself

You'll need Node 18+, the AWS CLI configured with credentials, and the CDK CLI (`npm install -g aws-cdk`).

**Frontend:**

```bash
cd notes-app-frontend
npm install
npm run dev              # opens on localhost:5173
```

**Backend:**

```bash
cd notes-app-backend
npm install
cd infra
cdk bootstrap            # one-time setup
cdk deploy               # creates everything in AWS
```

CDK prints an `ApiUrl` when it finishes. Paste that into `src/main.jsx`:

```js
window.__API_BASE__ = "https://your-api-id.execute-api.us-east-1.amazonaws.com/prod"
```

Then rebuild the frontend (`npm run build`), rename `dist` to `build`, and run `cdk deploy` again to push it to S3.

## AWS services

- **DynamoDB** — stores notes as documents, pay-per-request so it costs nothing at low usage
- **Lambda** (Node.js 20) — handles GET/POST/PUT/DELETE, one function for all routes
- **API Gateway** — REST API with CORS enabled
- **S3** — hosts the built React app
- **CloudFront** — CDN, HTTPS, and handles SPA routing (404 → index.html)

## Tearing it down

When you're done:

```bash
cd notes-app-backend/infra
cdk destroy
```

This deletes all AWS resources to save charges.
