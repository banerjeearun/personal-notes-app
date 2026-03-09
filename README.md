# Transcript

A personal notes app I built for quickly writing things down and finding them later. It has a rich text editor, tagging, color-coded moods, and full-text search. The backend is entirely serverless on AWS.

**Live demo:** https://d2uf3a88g4xh8i.cloudfront.net

## What it does

You open the app, hit "New Note", and start typing. Notes auto-save as you go. You can format text (bold, italic, underline, headings, lists, block quotes), tag notes for organization, and assign a mood color so you can visually scan your sidebar. Search works across titles, body text, and tags.

There's no login right now — it's a single-user app. All data lives in DynamoDB.

## How it's built

The frontend is a React SPA hosted on S3 behind CloudFront. The backend is a single Lambda function that handles all CRUD through API Gateway, storing notes in DynamoDB. Everything is defined as infrastructure-as-code using AWS CDK.

```
Browser → CloudFront → S3 (React)
                                    API Gateway → Lambda → DynamoDB
```

I went serverless because a personal notes app gets very little traffic. With pay-per-request pricing on both Lambda and DynamoDB, the running cost is effectively zero.

## Repo layout

```
notes-app-frontend/
  src/App.jsx              ← entire UI, rich text editor, formatting toolbar

notes-app-backend/
  lambda/notes.mjs         ← CRUD handler (one function, all routes)
  infra/notes-stack.mjs    ← CDK stack defining all AWS resources
  infra/app.mjs            ← CDK entry point
  package.json

PersonalNotesApp_Documentation.pdf
```

## Running locally

Need Node 18+, AWS CLI with credentials, and CDK CLI (`npm install -g aws-cdk`).

```bash
cd notes-app-frontend
npm install
npm run dev
```

Opens on localhost:5173. To connect it to the real backend, paste your API Gateway URL into `src/main.jsx`:

```js
window.__API_BASE__ = "https://your-api-id.execute-api.us-east-1.amazonaws.com/prod"
```

## Deploying

```bash
# build frontend
cd notes-app-frontend
npm run build
rm -rf build && mv dist build

# deploy everything
cd ../notes-app-backend/infra
cdk bootstrap          # first time only
cdk deploy
```

CDK will print the live URL when it's done.

## Features

- Rich text editor — bold, italic, underline, strikethrough, headings, bullet/numbered lists, block quotes
- Keyboard shortcuts (Cmd+B, Cmd+I, Cmd+U)
- Six mood colors (Ember, Ocean, Sage, Orchid, Rose, Honey) with a glow effect in the editor
- Tags with click-to-remove
- Search across everything
- Auto-save with 400ms debounce and a visual "saving" indicator
- Delete confirmation so you don't accidentally lose notes
- Animated aurora background, glassmorphism sidebar, staggered list animations
- Smart timestamps ("Just now", "5m ago", "3h ago")
- Word and character count

## AWS services

- **DynamoDB** — document store for notes, on-demand billing
- **Lambda** — Node.js 20, single function for all routes
- **API Gateway** — REST API with CORS
- **S3** — static hosting for the React build
- **CloudFront** — CDN, HTTPS, SPA routing

## Cleanup

```bash
cd notes-app-backend/infra
cdk destroy
```

Deletes everything so you don't get billed.