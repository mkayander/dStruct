import { afterEach, describe, expect, it, vi } from "vitest";

import {
  acknowledgeDraft,
  draftKey,
  readDraft,
  writeDraft,
} from "../PlaygroundDraft";

const identity = draftKey(null, "tree", "one", "javascript");
const draft = { identity, source: "original", value: "edited" };
const fresh = () => ({ current: null });

describe("playground drafts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it.each(["edited", ""])(
    "recovers %j with a fresh layout until reverted",
    (value) => {
      writeDraft(fresh(), { ...draft, value });
      expect(readDraft(fresh(), identity, draft.source)).toEqual({
        value,
        persisted: true,
      });
      writeDraft(fresh(), { ...draft, value: draft.source });
      expect(localStorage.getItem(identity)).toBeNull();
    },
  );

  it("isolates accounts, guest, project, solution, language and source revision", () => {
    const keys = [
      identity,
      draftKey("alice", "tree", "one", "javascript"),
      draftKey("bob", "tree", "one", "javascript"),
      draftKey(null, "graph", "one", "javascript"),
      draftKey(null, "tree", "two", "javascript"),
      draftKey(null, "tree", "one", "python"),
    ];
    keys.forEach((key, index) =>
      writeDraft(fresh(), { ...draft, identity: key, value: String(index) }),
    );
    keys.forEach((key, index) =>
      expect(readDraft(fresh(), key, draft.source)?.value).toBe(String(index)),
    );
    expect(readDraft(fresh(), identity, "changed upstream")).toBeNull();
  });

  it("ignores malformed data", () => {
    for (const raw of ["{", "null", JSON.stringify({ ...draft, value: 42 })]) {
      localStorage.setItem(identity, raw);
      expect(readDraft(fresh(), identity, draft.source)).toBeNull();
    }
  });

  it("keeps edits in memory on quota errors and retries on the next edit", () => {
    const buffer = fresh();
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("quota");
    });
    expect(writeDraft(buffer, draft)).toBe(false);
    expect(readDraft(buffer, identity, draft.source)).toEqual({
      value: draft.value,
      persisted: false,
    });
    expect(writeDraft(buffer, { ...draft, value: "new" })).toBe(true);
    expect(readDraft(fresh(), identity, draft.source)?.value).toBe("new");
  });

  it("handles denied access to storage itself", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readDraft(fresh(), identity, draft.source)).toBeNull();
    expect(writeDraft(fresh(), draft)).toBe(false);
  });

  it("preserves newer edits on an in-flight save and removes the final confirmed draft", () => {
    writeDraft(fresh(), { ...draft, value: "newer" });
    acknowledgeDraft(fresh(), draft);
    expect(readDraft(fresh(), identity, draft.value)?.value).toBe("newer");
    acknowledgeDraft(fresh(), {
      identity,
      source: draft.value,
      value: "newer",
    });
    expect(localStorage.getItem(identity)).toBeNull();
  });
});
