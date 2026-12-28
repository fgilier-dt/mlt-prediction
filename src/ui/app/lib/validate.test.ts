import { test } from "node:test";
import assert from "node:assert/strict";
import { isUuid, isVaultId } from "./validate.ts";

test("account UUID", () => {
  assert.ok(isUuid("123e4567-e89b-42d3-a456-426614174000"));
  assert.ok(isUuid("  123e4567-e89b-42d3-a456-426614174000 "));
  assert.ok(!isUuid("ssss"));
  assert.ok(!isUuid(""));
  assert.ok(!isUuid("123e4567-e89b-42d3-a456-42661417400")); // one char short
});

test("credential vault id", () => {
  assert.ok(isVaultId("CREDENTIALS_VAULT-0123456789ABCDEF"));
  assert.ok(!isVaultId("sssssss"));
  assert.ok(!isVaultId("CREDENTIALS_VAULT-"));
  assert.ok(!isVaultId("CREDENTIALS_VAULT-XYZ"));
});
