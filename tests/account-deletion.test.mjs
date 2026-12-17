// Account deletion (NFR-07 gap C-3, wave 12-20): the order in lib/account-deletion.ts. The Firebase user is
// deleted only after the backend erase answered ok; a refusal (backend down, demo account) leaves it in place.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteAccount } from "../lib/account-deletion.ts";

function steps(erase, { recent = true, firebase = async () => {} } = {}) {
  const calls = [];
  return {
    calls,
    recentSignIn: () => recent,
    eraseBackend: async () => (calls.push("erase"), erase()),
    deleteFirebaseUser: async () => (calls.push("firebase"), firebase()),
    signOut: async () => void calls.push("signOut"),
  };
}

test("success erases the backend, then deletes the Firebase user, then signs out", async () => {
  const s = steps(async () => ({ ok: true }));
  assert.deepEqual(await deleteAccount(s), { state: "deleted" });
  assert.deepEqual(s.calls, ["erase", "firebase", "signOut"]);
});

test("a backend failure shows its error and leaves the Firebase user", async () => {
  const refused = steps(async () => ({ ok: false, message: "Nothing was deleted; please try again." }));
  assert.deepEqual(await deleteAccount(refused), { state: "failed", message: "Nothing was deleted; please try again.", firebaseKept: true });
  assert.deepEqual(refused.calls, ["erase"]);
  const offline = steps(async () => {
    throw new TypeError("fetch failed");
  });
  assert.equal((await deleteAccount(offline)).state, "failed");
  assert.deepEqual(offline.calls, ["erase"]);
});

test("the demo account is refused by the server and keeps its Firebase user", async () => {
  const s = steps(async () => ({ ok: false, message: "The shared demo account can only view sample content." }));
  const result = await deleteAccount(s);
  assert.equal(result.state, "failed");
  assert.deepEqual(s.calls, ["erase"]);
});

test("an old sign-in re-authenticates before anything is erased; a late recent-login error asks again", async () => {
  const stale = steps(async () => ({ ok: true }), { recent: false });
  assert.deepEqual(await deleteAccount(stale), { state: "reauth" });
  assert.deepEqual(stale.calls, []);
  const late = steps(async () => ({ ok: true }), {
    firebase: async () => {
      throw Object.assign(new Error("x"), { code: "auth/requires-recent-login" });
    },
  });
  assert.deepEqual(await deleteAccount(late), { state: "reauth" });
  assert.deepEqual(late.calls, ["erase", "firebase"]);
});
