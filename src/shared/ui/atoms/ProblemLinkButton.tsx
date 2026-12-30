import Image from "next/image";
import React from "react";

import { Glyph } from "#/shared/ui/studio/Controls";

const ICON_SIZE = 24;

type SiteData = {
  title: string;
  icon: React.ReactNode;
};

const getSiteFromUrl = (url: string): SiteData => {
  const data = new URL(url);
  const name = data.hostname.split(".").at(-2);

  const result: SiteData = {
    title: "",
    icon: null,
  };

  switch (name) {
    case "leetcode":
      result.title = "Open this problem on LeetCode";
      result.icon = (
        <Image
          src="/LeetCode_logo_rvs.png"
          alt="LeetCode Logo"
          height={ICON_SIZE}
          width={ICON_SIZE}
          style={{ marginTop: "1px" }}
        />
      );
      break;

    default:
      result.title = `Open this problem on ${name}`;
      result.icon = <Glyph name="arrow" />;
  }

  return result;
};

type ProblemLinkButtonProps = {
  problemLink: string;
};

export const ProblemLinkButton: React.FC<ProblemLinkButtonProps> = ({
  problemLink,
}) => {
  if (!URL.canParse(problemLink) || !/^https?:\/\//i.test(problemLink))
    return null;
  const site = getSiteFromUrl(problemLink);
  return (
    <a
      title={site.title}
      aria-label={site.title}
      href={problemLink}
      target="_blank"
      rel="noopener noreferrer"
    >
      {site.icon}
    </a>
  );
};
