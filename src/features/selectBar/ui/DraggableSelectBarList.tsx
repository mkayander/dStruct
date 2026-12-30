import {
  DragDropContext,
  Droppable,
  type DroppableProvided,
  type DroppableStateSnapshot,
  type OnDragEndResponder,
} from "@hello-pangea/dnd";
import type { ReactNode } from "react";

import styles from "./choices.module.css";

type Props = {
  isLoading?: boolean;
  isEmpty?: boolean;
  droppableId: string;
  onItemDragEnd: OnDragEndResponder;
  isEditable?: boolean;
  handleAddItem?: () => void;
  addItemTitle?: string;
  children: (
    provided: DroppableProvided,
    snapshot: DroppableStateSnapshot,
  ) => ReactNode;
};

export function DraggableSelectBarList({
  isLoading,
  isEmpty,
  droppableId,
  onItemDragEnd,
  isEditable,
  handleAddItem,
  addItemTitle,
  children,
}: Props) {
  return (
    <DragDropContext onDragEnd={onItemDragEnd}>
      <Droppable
        droppableId={droppableId}
        direction="horizontal"
        isDropDisabled={!isEditable}
        isCombineEnabled={false}
        ignoreContainerClipping
      >
        {(provided, snapshot) => (
          <div
            {...provided.droppableProps}
            ref={provided.innerRef}
            className={styles.choices}
            aria-busy={isLoading}
          >
            {isEmpty && <span className={styles.loading} aria-hidden="true" />}
            {children(provided, snapshot)}
            {provided.placeholder}
            {isEditable && (
              <button
                type="button"
                aria-label={addItemTitle}
                title={addItemTitle}
                disabled={isLoading}
                onClick={handleAddItem}
              >
                +
              </button>
            )}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}
