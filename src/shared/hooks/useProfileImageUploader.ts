"use client";

import type { PresignedPost } from "@aws-sdk/s3-presigned-post";
import axios from "axios";
import type { useSession } from "next-auth/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { api } from "#/shared/api";
import { getImageUrl } from "#/shared/lib";

type SessionHook = ReturnType<typeof useSession>;
type Status = "loading" | "done" | "failed";

const getAvatarFileName = (username: string, url: string, imageBlob: Blob) => {
  const origin = new URL(url).hostname.replaceAll(".", "-");

  return `avatars/${username.replaceAll(" ", "_")}-avatar[${origin}].${
    imageBlob.type.split("/")[1]
  }`;
};

export const useProfileImageUploader = (session: SessionHook) => {
  const { id, name, image, bucketImage } = session.data?.user ?? {};
  const knownImage = useRef(bucketImage);
  const [status, setStatus] = useState<Status>(
    bucketImage ? "done" : "loading",
  );
  const mutation = api.user.setBucketImage.useMutation();
  const saveImage = useEffectEvent((imageName?: string) =>
    mutation.mutateAsync({ imageName }),
  );
  const refreshSession = useEffectEvent(() => session.update());

  // Verify or upload the profile image once session image state is available.
  useEffect(() => {
    if (!id || (bucketImage && bucketImage === knownImage.current)) return;
    let active = true;

    (async () => {
      if (bucketImage) {
        try {
          await axios.head(getImageUrl(bucketImage) + "?no-cache");
          return;
        } catch (error) {
          if (
            !active ||
            !axios.isAxiosError(error) ||
            error.response?.status !== 404
          )
            return;
          await saveImage();
        }
      }

      if (!active || !image) return;

      const { data: imageBlob } = await axios.get<Blob>(image, {
        responseType: "blob",
      });
      if (!active) return;
      const filename = getAvatarFileName(name || id, image, imageBlob);
      const fileType = encodeURIComponent(imageBlob.type);

      const file = new File([imageBlob], filename);

      const awsResponse = await axios.get<PresignedPost>(
        `/api/upload-url?file=${encodeURIComponent(
          filename,
        )}&fileType=${fileType}`,
      );
      const { url, fields } = awsResponse.data;
      if (!active) return;

      const formData = new FormData();

      Object.entries(fields).forEach(([key, value]) => {
        formData.append(key, value);
      });
      formData.append("file", file);

      await axios.post(url, formData);

      if (!active) return;
      await saveImage(filename);
      if (!active) return;
      knownImage.current = filename;
      setStatus("done");
      await refreshSession();
    })().catch(() => {
      // The provider photo or initials remain usable when storage is unavailable.
      if (active) setStatus("failed");
    });
    return () => {
      active = false;
    };
  }, [id, name, image, bucketImage]);

  return status;
};
