import React, { type Ref } from "react";

import {
  MainAppBar,
  type MainAppBarProps,
} from "#/features/appBar/ui/MainAppBar";
import { Footer } from "#/shared/ui/organisms/Footer";
import {
  PageScrollContainer,
  type PageScrollContainerProps,
} from "#/shared/ui/templates/PageScrollContainer";

export type MainLayoutProps = Omit<React.ComponentProps<"div">, "onScroll"> & {
  children: React.ReactNode;
  isLoading?: boolean;
  headerPosition?: MainAppBarProps["position"];
  onScroll?: PageScrollContainerProps["onScroll"];
  pageScrollViewportRef?: Ref<HTMLDivElement | null>;
};

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  isLoading,
  headerPosition = "sticky",
  onScroll,
  pageScrollViewportRef,
  ...restProps
}) => {
  return (
    <PageScrollContainer
      isPage={true}
      style={{ height: "100vh" }}
      onScroll={onScroll}
      viewportRef={pageScrollViewportRef}
    >
      <div style={{ minHeight: "100vh" }} {...restProps}>
        <MainAppBar position={headerPosition} />
        <main style={{ minHeight: "85vh" }}>
          {isLoading ? <progress style={{ width: "100%" }} /> : children}
        </main>
        <Footer />
      </div>
    </PageScrollContainer>
  );
};
