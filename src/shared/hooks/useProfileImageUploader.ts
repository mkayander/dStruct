"use client";

import type { PresignedPost } from "@aws-sdk/s3-presigned-post";
import axios from "axios";
import type { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

import { api } from "#/shared/api";
import { getImageUrl } from "#/shared/lib";

type SessionHook = ReturnType<typeof useSession>;
type Status = "loading" | "done";

const getAvatarFileName = (username: string, url: string, imageBlob: Blob) => {
  const origin = new URL(url).hostname.replaceAll(".", "-");

  return `avatars/${username.replaceAll(" ", "_")}-avatar[${origin}].${
    imageBlob.type.split("/")[1]
  }`;
};

export const useProfileImageUploader = (session: SessionHook) => {
  const sessionBucketImage = session.data?.user.bucketImage;
  const [missingBucketImage, setMissingBucketImage] = useState<
    string | undefined
  >();
  const bucketImage =
    sessionBucketImage === missingBucketImage ? undefined : sessionBucketImage;
  const [status, setStatus] = useState<Status>(
    bucketImage ? "done" : "loading",
  );
  const [isLoading, setIsLoading] = useState(false);

  const mutation = api.user.setBucketImage.useMutation();
  const mutationRef = useRef(mutation);

  useEffect(() => {
    mutationRef.current = mutation;
  });

  // Verify or upload the profile image once session image state is available.
  useEffect(() => {
    if (status === "done" || isLoading) return;

    (async () => {
      if (bucketImage) {
        try {
          await axios.head(getImageUrl(bucketImage) + "?no-cache");
        } catch (error) {
          if (axios.isAxiosError(error) && error.response?.status === 404) {
            await mutationRef.current.mutateAsync({ imageName: undefined });
            setMissingBucketImage(bucketImage);
          }
        }
      }

      if (!session.data?.user.image || bucketImage) return;

      setIsLoading(true);

      const { data: imageBlob } = await axios.get<Blob>(
        session.data.user.image,
        { responseType: "blob" },
      );
      const filename = getAvatarFileName(
        session.data.user.name || session.data.user.id,
        session.data.user.image,
        imageBlob,
      );
      const fileType = encodeURIComponent(imageBlob.type);

      const file = new File([imageBlob], filename);

      const awsResponse = await axios.get<PresignedPost>(
        `/api/upload-url?file=${encodeURIComponent(
          filename,
        )}&fileType=${fileType}`,
      );
      const { url, fields } = awsResponse.data;

      const formData = new FormData();

      Object.entries(fields).forEach(([key, value]) => {
        formData.append(key, value);
      });
      formData.append("file", file);

      await axios.post(url, formData);

      await mutationRef.current.mutateAsync({ imageName: filename });

      setStatus("done");
      setIsLoading(false);
    })();
  }, [bucketImage, isLoading, session.data, status]);

  return status;
};
