import { TRPCClientError } from "@trpc/client";
import { useFormik } from "formik";
import React, { useEffect, useState } from "react";
import slugify from "slugify";
import * as yup from "yup";

import { categoryLabels } from "#/entities/category/model/categoryLabels";
import { getDifficultyValue } from "#/entities/difficulty/lib/getDifficultyValue";
import { difficultyLabels } from "#/entities/difficulty/model/difficultyLabels";
import { projectSlice } from "#/features/project/model/projectSlice";
import {
  ProjectCategory,
  ProjectDifficulty,
} from "#/server/db/generated/enums";
import type { RouterOutputs } from "#/shared/api";
import { api } from "#/shared/api";
import { usePlaygroundSlugs, usePrevious } from "#/shared/hooks";
import { Description, Field } from "#/shared/ui/molecules/Field";
import { useSnackbar } from "#/shared/ui/providers/ClientSnackbarProvider";
import { Control, Select } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";
import styles from "#/shared/ui/studio/modal.module.css";
import { useAppDispatch } from "#/store/hooks";

const categoriesList = Object.values(ProjectCategory);
const difficultiesList = Object.values(ProjectDifficulty);

const validationSchema = yup.object({
  projectName: yup
    .string()
    .trim()
    .min(3, "Project name must be at least 3 characters")
    .max(190, "Project name must be at most 190 characters")
    .required("Project name is required"),
  projectSlug: yup
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .max(190, "Slug must be at most 190 characters")
    .matches(/^[a-zA-Z0-9](-?[a-zA-Z0-9])*$/, "Must be a valid URI slug"),
  projectCategory: yup.string().required("Project category is required"),
  projectDescription: yup
    .string()
    .max(500, "Description must be at most 500 characters"),
  projectLcLink: yup.string().url("Must be a valid URL"),
});

enum ProblemFetchStatus {
  IDLE,
  SUCCESS,
  ERROR,
  INVALID_URL,
}

type ProjectModalProps = {
  open: boolean;
  onClose: () => void;
  currentProject?: RouterOutputs["project"]["getBySlug"];
  isEditMode: boolean;
};

export const ProjectModal: React.FC<ProjectModalProps> = ({
  onClose,
  isEditMode,
  currentProject,
  ...props
}) => {
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();

  const [problemFetchStatus, setProblemFetchStatus] = useState(
    ProblemFetchStatus.IDLE,
  );

  const prevEditMode = usePrevious(isEditMode);

  const problemFetchResetKey = `${isEditMode}:${currentProject?.id ?? ""}`;
  const [trackedProblemFetchResetKey, setTrackedProblemFetchResetKey] =
    useState(problemFetchResetKey);
  if (trackedProblemFetchResetKey !== problemFetchResetKey) {
    setTrackedProblemFetchResetKey(problemFetchResetKey);
    setProblemFetchStatus(ProblemFetchStatus.IDLE);
  }

  const createProject = api.project.create.useMutation();
  const editProject = api.project.update.useMutation();
  const deleteProject = api.project.delete.useMutation();
  const fetchLeetCodeQuestion = api.leetcode.getQuestionMetadata.useMutation();
  const trpcUtils = api.useUtils();

  const { setProject, clearSlugs } = usePlaygroundSlugs();

  const formik = useFormik({
    initialValues: {
      projectName: "",
      projectSlug: "",
      projectCategory: "" as ProjectCategory,
      projectDifficulty: "" as ProjectDifficulty | undefined,
      projectDescription: "",
      projectLcLink: "",
      isPublic: true,
    },
    validationSchema: validationSchema,
    onSubmit: async (values, formikHelpers) => {
      let successMessage = "";
      try {
        if (isEditMode && currentProject) {
          await editProject.mutateAsync({
            projectId: currentProject.id,
            title: values.projectName,
            slug: values.projectSlug,
            category: values.projectCategory,
            difficulty: values.projectDifficulty,
            description: values.projectDescription,
            lcLink: values.projectLcLink,
            isPublic: values.isPublic,
          });
          successMessage = `Project "${values.projectName}" was successfully updated 📝`;
          void trpcUtils.project.getBySlug.invalidate(values.projectSlug);
        } else {
          await createProject.mutateAsync({
            title: values.projectName,
            slug: values.projectSlug,
            category: values.projectCategory,
            difficulty: values.projectDifficulty,
            description: values.projectDescription,
            lcLink: values.projectLcLink,
            isPublic: values.isPublic,
          });
          successMessage = "New project was created successfully 🎉";
        }

        await trpcUtils.project.allBrief.invalidate();
        void setProject(values.projectSlug);
        onClose();
        formikHelpers.resetForm();

        if (successMessage) {
          enqueueSnackbar(successMessage, {
            variant: "success",
          });
        }
      } catch (error: unknown) {
        if (error instanceof TRPCClientError && error.data.httpStatus === 400) {
          formikHelpers.setErrors({
            projectName: error.message,
          });
        } else if (error instanceof Error) {
          enqueueSnackbar(error.message, {
            variant: "error",
          });
        } else {
          enqueueSnackbar("Something went wrong", {
            variant: "error",
          });
          console.error(error);
        }
      }
    },
  });

  // Refresh form values when the selected record changes.
  useEffect(() => {
    if (isEditMode && currentProject) {
      formik.setValues({
        projectName: currentProject.title,
        projectSlug: currentProject.slug,
        projectCategory: currentProject.category,
        projectDescription: currentProject.description ?? "",
        projectDifficulty: currentProject.difficulty || undefined,
        projectLcLink: currentProject.lcLink ?? "",
        isPublic: currentProject.isPublic,
      });
    } else if (prevEditMode && !isEditMode) {
      formik.resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode, currentProject]);

  const handleDeleteProject = async () => {
    if (!currentProject) return;
    if (
      !confirm(
        `Are you sure you want to delete the "${currentProject.title}" project? This action cannot be undone.`,
      ) // TODO: Replace with a custom modal
    )
      return;

    await deleteProject.mutateAsync({
      projectId: currentProject.id,
    });
    dispatch(projectSlice.actions.clear());
    await trpcUtils.project.allBrief.invalidate();
    void clearSlugs();
    onClose();
    formik.resetForm();

    enqueueSnackbar(
      `Project "${currentProject.title}" was successfully deleted 🧹`,
      {
        variant: "success",
      },
    );
  };

  const handleGenerateSlug = (value?: string) => {
    formik.setFieldValue(
      "projectSlug",
      slugify(value ?? formik.values.projectName, {
        lower: true,
        strict: true,
      }),
    );
  };

  const handleFetchProblemData = async () => {
    setProblemFetchStatus(ProblemFetchStatus.IDLE);
    try {
      const url = new URL(formik.values.projectLcLink);
      const pathItems = url.pathname.split("/");
      const titleSlug = pathItems[2];
      if (
        url.hostname !== "leetcode.com" ||
        pathItems[1] !== "problems" ||
        !titleSlug
      ) {
        setProblemFetchStatus(ProblemFetchStatus.INVALID_URL);
        enqueueSnackbar("Invalid LeetCode URL", {
          variant: "error",
        });
        return;
      }

      const question = await fetchLeetCodeQuestion.mutateAsync({
        titleSlug,
      });
      if (!question) {
        setProblemFetchStatus(ProblemFetchStatus.ERROR);
        enqueueSnackbar("Failed to fetch problem data!", {
          variant: "error",
        });
        return;
      }

      void formik.setValues({
        ...formik.values,
        projectName: question.title,
        projectSlug: question.titleSlug,
        projectDifficulty: getDifficultyValue(question.difficulty),
      });
      setProblemFetchStatus(ProblemFetchStatus.SUCCESS);
      enqueueSnackbar("Problem data was successfully fetched 🎉", {
        variant: "success",
      });
    } catch (error) {
      console.error(error);
      setProblemFetchStatus(ProblemFetchStatus.ERROR);
      enqueueSnackbar("Failed to fetch problem data!", {
        variant: "error",
      });
    }
  };

  return (
    <Modal
      {...props}
      title={isEditMode ? "Edit Project" : "Create New Project"}
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={formik.handleSubmit}>
        <label className={styles.field}>
          Category
          <Select
            id="projectCategory"
            name="projectCategory"

            required
            disabled={formik.isSubmitting}
            value={formik.values.projectCategory}
            onChange={formik.handleChange}
            aria-invalid={
              formik.touched.projectCategory &&
              Boolean(formik.errors.projectCategory)
            }
          >
            {categoriesList.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category]}
              </option>
            ))}
          </Select>
        </label>
        <Field
          id="projectName"
          name="projectName"
          label="Name"

          required
          disabled={formik.isSubmitting}
          value={formik.values.projectName}
          onChange={(ev) => {
            formik.handleChange(ev);
            if (!formik.touched.projectSlug) {
              handleGenerateSlug(ev.target.value);
            }
          }}
          error={
            formik.touched.projectName && Boolean(formik.errors.projectName)
          }
          helperText={
            (formik.touched.projectName && formik.errors.projectName) ||
            "Enter a name for your new project."
          }
        />
        <Field
          id="projectSlug"
          name="projectSlug"
          label="Slug"

          disabled={formik.isSubmitting}
          value={formik.values.projectSlug}
          onChange={formik.handleChange}
          error={
            formik.touched.projectSlug && Boolean(formik.errors.projectSlug)
          }
          helperText={
            (formik.touched.projectSlug && formik.errors.projectSlug) ||
            "You can edit a slug that's used in the URL to this project."
          }
        />
        <label className={styles.field}>
          Difficulty
          <Select
            id="projectDifficulty"
            name="projectDifficulty"

            required
            disabled={formik.isSubmitting}
            value={formik.values.projectDifficulty ?? ""}
            onChange={formik.handleChange}
            aria-invalid={
              formik.touched.projectDifficulty &&
              Boolean(formik.errors.projectDifficulty)
            }
          >
            {difficultiesList.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficultyLabels[difficulty]}
              </option>
            ))}
          </Select>
        </label>
        <Description
          id="projectDescription"
          name="projectDescription"
          label="Description"

          disabled={formik.isSubmitting}
          value={formik.values.projectDescription}
          onChange={formik.handleChange}
          error={
            formik.touched.projectDescription &&
            Boolean(formik.errors.projectDescription)
          }
          helperText={
            (formik.touched.projectDescription &&
              formik.errors.projectDescription) ||
            "Optional project description."
          }
        />

        <Field
          id="projectLcLink"
          name="projectLcLink"
          label="Problem Link"

          disabled={formik.isSubmitting}
          value={formik.values.projectLcLink}
          onChange={formik.handleChange}
          error={
            formik.touched.projectLcLink && Boolean(formik.errors.projectLcLink)
          }
          helperText={
            (formik.touched.projectLcLink && formik.errors.projectLcLink) ||
            "Where you found this problem. For example, LeetCode."
          }
        />
        <div className={styles.actions}>
          <Control
            title="Fetch and apply problem data from LeetCode"
            aria-busy={fetchLeetCodeQuestion.isPending}
            disabled={
              fetchLeetCodeQuestion.isPending ||
              Boolean(
                !formik.values.projectLcLink || formik.errors.projectLcLink,
              )
            }
            onClick={handleFetchProblemData}
          >
            Fetch Data
          </Control>
          {problemFetchStatus === ProblemFetchStatus.SUCCESS && (
            <span role="status">Problem data applied successfully!</span>
          )}
        </div>
        <label>
          <input
            type="checkbox"
            id="isPublic"
            name="isPublic"
            disabled={formik.isSubmitting}
            checked={formik.values.isPublic}
            onChange={formik.handleChange}
          />{" "}
          Public
        </label>
        <div className={styles.actions}>
          {isEditMode && (
            <Control
              className={styles.danger}
              disabled={deleteProject.isPending || formik.isSubmitting}
              onClick={handleDeleteProject}
            >
              Delete
            </Control>
          )}
          <Control onClick={onClose}>Cancel</Control>
          <Control
            type="submit"
            disabled={formik.isSubmitting || deleteProject.isPending}
            data-primary="true"
          >
            {isEditMode ? "Update" : "Create"}
          </Control>
        </div>
      </form>
    </Modal>
  );
};
