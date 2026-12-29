"use client";
import dynamic from "next/dynamic";

export const Mission = dynamic(
  () => import("./Mission").then((module) => module.Mission),
  { ssr: false, loading: () => <p>Loading maze…</p> },
);
