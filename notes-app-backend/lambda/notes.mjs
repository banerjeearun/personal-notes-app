// backend/lambda/notes.mjs
// AWS Lambda handler for Notes CRUD — deployed behind API Gateway

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  DeleteCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import crypto from "crypto";

const client = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(client);
const TABLE = process.env.NOTES_TABLE || "PersonalNotes";

// ─── Helpers ────────────────────────────────────────────────────────
const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const respond = (statusCode, body) => ({
  statusCode,
  headers,
  body: JSON.stringify(body),
});

// ─── Handler ────────────────────────────────────────────────────────
export const handler = async (event) => {
  const method = event.httpMethod || event.requestContext?.http?.method;
  const path = event.path || event.rawPath || "";

  // CORS preflight
  if (method === "OPTIONS") return respond(200, {});

  try {
    // GET /notes — list all notes
    if (method === "GET" && path.endsWith("/notes")) {
      const result = await ddb.send(new ScanCommand({ TableName: TABLE }));
      const sorted = (result.Items || []).sort(
        (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
      );
      return respond(200, sorted);
    }

    // GET /notes/{id} — get single note
    if (method === "GET" && path.includes("/notes/")) {
      const id = path.split("/notes/")[1];
      const result = await ddb.send(
        new GetCommand({ TableName: TABLE, Key: { id } })
      );
      if (!result.Item) return respond(404, { error: "Note not found" });
      return respond(200, result.Item);
    }

    // POST /notes — create or update a note
    if (method === "POST" && path.endsWith("/notes")) {
      const body = JSON.parse(event.body || "{}");
      const note = {
        id: body.id || crypto.randomUUID(),
        title: body.title || "Untitled",
        content: body.content || "",
        tags: body.tags || [],
        color: body.color || null,
        createdAt: body.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: TABLE, Item: note }));
      return respond(200, note);
    }

    // PUT /notes/{id} — update a note
    if (method === "PUT" && path.includes("/notes/")) {
      const id = path.split("/notes/")[1];
      const body = JSON.parse(event.body || "{}");
      const note = {
        ...body,
        id,
        updatedAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: TABLE, Item: note }));
      return respond(200, note);
    }

    // DELETE /notes/{id}
    if (method === "DELETE" && path.includes("/notes/")) {
      const id = path.split("/notes/")[1];
      await ddb.send(new DeleteCommand({ TableName: TABLE, Key: { id } }));
      return respond(200, { deleted: true, id });
    }

    return respond(404, { error: "Not found" });
  } catch (err) {
    console.error("Lambda error:", err);
    return respond(500, { error: "Internal server error", message: err.message });
  }
};
