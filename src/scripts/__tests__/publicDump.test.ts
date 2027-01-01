import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { assertPublicDump } from "../publicDump";

const fixture = {
  projects: { public: { id: "public", isPublic: true } },
  testCases: { sample: { id: "sample", projectId: "public" } },
  solutions: { example: { id: "example", projectId: "public" } },
};

test("accepts only explicitly public projects with matching IDs", () => {
  assertPublicDump(fixture);
  for (const isPublic of [false, null, undefined, "true", 1]) {
    expect(() =>
      assertPublicDump({
        ...fixture,
        projects: { public: { id: "public", isPublic } },
      }),
    ).toThrow();
  }
  expect(() =>
    assertPublicDump({
      ...fixture,
      projects: { public: { id: "other", isPublic: true } },
    }),
  ).toThrow();
});

test.each(["solutions", "testCases"])("rejects orphaned %s", (group) => {
  for (const projectId of ["private", "constructor", "__proto__"]) {
    expect(() =>
      assertPublicDump({
        ...fixture,
        [group]: { child: { id: "child", projectId } },
      }),
    ).toThrow();
  }
});

test("all checked-in dumps contain only public projects and their children", () => {
  const paths = readdirSync("public-dumps", {
    recursive: true,
    withFileTypes: true,
  });
  for (const file of paths.filter((entry) => !entry.isDirectory())) {
    expect(file.isFile() && file.name.endsWith(".json")).toBe(true);
    assertPublicDump(
      JSON.parse(readFileSync(join(file.parentPath, file.name), "utf8")),
    );
  }
});
