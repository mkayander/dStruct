export const lessonSlug = "studio-skip-root-v1";
export const lessonCode = {
  javascript: `return function mirror(root) {
  if (!root || (!root.left && !root.right)) return root;
  mirror(root.left);
  mirror(root.right);
  if (root.val === 1) return root;
  const left = root.left;
  root.left = root.right;
  root.right = left;
  return root;
}`,
  python: `def mirror(root):
    if not root or (not root.left and not root.right):
        return root
    mirror(root.left)
    mirror(root.right)
    if root.val == 1: return root
    root.left, root.right = root.right, root.left
    return root`,
};

export function lessonLine(source: string | null | undefined) {
  if (!source || !Object.values(lessonCode).some((code) => code === source))
    return;
  return source.split("\n").findIndex((line) => line.includes("root.val")) + 1;
}
