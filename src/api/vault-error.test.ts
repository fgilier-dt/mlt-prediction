import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyVaultError } from "./vault-error.ts";

test("message seen in the app when the ID does not exist", () => {
  assert.equal(classifyVaultError(new Error("Credential with ID: CREDENTIALS_VAULT-0123456789ABCDE0 not found")), "vault_not_found");
  assert.equal(classifyVaultError({ response: { status: 404 } }), "vault_not_found");
});
test("scope / permission problems", () => {
  assert.equal(classifyVaultError(new Error("OAuth token is missing required scope. Use one of: [environment-api:credentials:read]")), "vault_scope");
  assert.equal(classifyVaultError(new Error("Requested credentials with unsupported scope. Only APP_ENGINE scope is supported.")), "vault_scope");
  assert.equal(classifyVaultError({ response: { status: 403 } }), "vault_scope");
});
test("anything else is unknown", () => assert.equal(classifyVaultError(new Error("socket hang up")), null));
