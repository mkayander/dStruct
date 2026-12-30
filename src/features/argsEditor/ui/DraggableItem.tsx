import {
  Draggable,
  type DraggableProvided,
  type DraggableStateSnapshot,
} from "@hello-pangea/dnd";
import React from "react";

type DraggableItemProps = {
  id: string;
  index: number;
  isDragDisabled?: boolean;
  children: (
    provided: DraggableProvided,
    snapshot: DraggableStateSnapshot,
  ) => React.ReactNode;
};

export const DraggableItem: React.FC<DraggableItemProps> = ({
  id,
  index,
  isDragDisabled,
  children,
}) => {
  return (
    <Draggable
      key={id}
      draggableId={id}
      index={index}
      isDragDisabled={isDragDisabled}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          style={{
            ...provided.draggableProps.style,
            opacity: snapshot.isDragging ? 0.8 : 1,
          }}
        >
          {children(provided, snapshot)}
        </div>
      )}
    </Draggable>
  );
};
