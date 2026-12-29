import {
  graphExamples,
  graphInputs,
  graphProgram,
} from "#/features/studio/graphExamples";
import { lessonCode, lessonSlug } from "#/features/studio/lesson";
import { scenes } from "#/features/studio/manifest";
import { fixture } from "#/features/studio/recording";
import { starter } from "#/features/studio/starters";

import { authoredExercises } from "./authoredExercises";
import { createBundledProblem } from "./offlineExamples";
import { practiceExamples } from "./practiceExamples";

const examples = scenes.map((scene) => {
  const { src, input } = fixture(scene);
  const { name, type, category, description, pythonCode } = starter(scene);
  return createBundledProblem(
    {
      slug: scene.slug,
      title: scene.title,
      category,
      description,
      pythonCode,
      code: src,
      args: { [name]: { name, type, input: JSON.stringify(input), order: 0 } },
      isPublic: true,
      offlinePublication: true,
    },
    "studio:" + scene.id,
    "2026-12-28T00:00:00.000Z",
  );
});

const graphs = graphExamples.map((example) => {
  const { roads, parent, trace } = graphInputs(example);
  const weighted = example.method === "Dijkstra";
  return createBundledProblem(
    {
      slug: example.slug,
      title: example.title,
      category: "GRAPH",
      description:
        "Find a route from S to T in alphabetical neighbor order. Each road gives two stations and a nonnegative whole cost. " +
        (weighted
          ? "Use directed roads. Return the cost, a middle dot and the path. Try changing the toll on A T."
          : "Use undirected roads. Return the path with arrows between stations. Try removing B T.") +
        " The parent array records predecessors in order " +
        trace.vertices.join(", ") +
        ". Leave its starting entries as dashes. Return No route if T is unreachable.",
      args: {
        roads: {
          name: "roads",
          input: JSON.stringify(roads),
          type: "array",
          order: 0,
        },
        parent: {
          name: "parent",
          input: JSON.stringify(parent),
          type: "array",
          order: 1,
        },
      },
      code: graphProgram(example, false),
      pythonCode: graphProgram(example, true),
      isPublic: true,
      offlinePublication: true,
    },
    "studio:" + example.id,
    "2026-12-29T00:00:00.000Z",
  );
});

const prefix = createBundledProblem(
  {
    ...authoredExercises.find(
      ({ example }) => example.slug === "replace-words",
    )!.example,
    slug: "studio-prefix-v1",
    isPublic: true,
    offlinePublication: true,
  },
  "studio:prefix-v1",
  "2026-12-28T00:00:00.000Z",
);

const lessonId = "studio:skip-root-v1";
const mirror = practiceExamples.find(
  (item) => item.project.slug === "practice-v1-invert-binary-tree",
)!;
const lesson = {
  project: {
    ...mirror.project,
    id: lessonId,
    slug: lessonSlug,
    title: "Debug a missing swap",
    description:
      "Run the broken mirror function. Both subtrees change but the root keeps its children. Find the early return and edit the code. Then try Case 2 on a sparse tree.",
  },
  cases: mirror.cases.slice(0, 2).map((item) => ({
    ...item,
    id: lessonId + ":" + item.slug,
    projectId: lessonId,
  })),
  solutions: mirror.solutions.map((item) => ({
    ...item,
    id: lessonId + ":" + item.slug,
    projectId: lessonId,
    title: "Find the missing swap",
    code: lessonCode.javascript,
    pythonCode: lessonCode.python,
  })),
};
export function studioProblem(key: { id: string } | { slug: string }) {
  return [lesson, prefix, ...examples, ...graphs, ...practiceExamples].find(
    ({ project }) =>
      "id" in key ? key.id === project.id : key.slug === project.slug,
  );
}
