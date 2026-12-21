import { S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { NextResponse } from "next/server";

import { env } from "#/env/server.mjs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const file = url.searchParams.get("file");
  const fileType = url.searchParams.get("fileType");

  if (!file || !fileType) {
    return NextResponse.json(
      { message: "file and fileType query params are required" },
      { status: 400 },
    );
  }

  if (!env.ACCESS_KEY || !env.SECRET_KEY || !env.BUCKET_NAME) {
    return NextResponse.json(
      { message: "Uploads unavailable" },
      { status: 503 },
    );
  }

  const s3 = new S3Client({
    credentials: {
      accessKeyId: env.ACCESS_KEY,
      secretAccessKey: env.SECRET_KEY,
    },
    region: "eu-central-1",
  });

  const post = await createPresignedPost(s3, {
    Bucket: env.BUCKET_NAME,
    Key: file,
    Fields: {
      "Content-Type": fileType,
    },
    Expires: 60,
    Conditions: [["content-length-range", 0, 1048576]],
  });

  return NextResponse.json(post);
}
