import {
  DragDropContext,
  Droppable,
  type OnDragEndResponder,
} from "@hello-pangea/dnd";
import React from "react";

import styles from "./arguments.module.css";

type DraggableArgsListProps = {
  onDragEnd: OnDragEndResponder;
  children: React.ReactNode;
  renderAddButton?: () => React.ReactNode;
};

export const DraggableArgsList: React.FC<DraggableArgsListProps> = ({
  onDragEnd,
  children,
  renderAddButton,
}) => {
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId="args-list">
        {(provided) => (
          <div
            {...provided.droppableProps}
            ref={provided.innerRef}
            className={styles.list}
          >
            {children}
            {provided.placeholder}
            {renderAddButton?.()}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
};
