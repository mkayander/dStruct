import { Draggable, type DroppableStateSnapshot } from "@hello-pangea/dnd";
import type { MouseEventHandler } from "react";

import styles from "./choices.module.css";

type Props = {
  id: string;
  index: number;
  droppableSnapshot: DroppableStateSnapshot;
  label: string;
  disabled?: boolean;
  isCurrent: boolean;
  isEditable: boolean;
  onClick: () => void;
  onEditClick?: MouseEventHandler<HTMLButtonElement>;
  editLabel?: string;
};
export function DraggableSelectBarChip({
  id,
  index,
  droppableSnapshot,
  label,
  disabled,
  isCurrent,
  isEditable,
  onClick,
  onEditClick,
  editLabel,
}: Props) {
  return (
    <Draggable
      draggableId={id}
      index={index}
      isDragDisabled={!isEditable || disabled}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={styles.choice}
          data-dragging={snapshot.isDragging}
        >
          {provided.dragHandleProps && (
            <span
              {...provided.dragHandleProps}
              className={styles.drag}
              aria-label={label}
            >
              ⠿
            </span>
          )}
          <button
            type="button"
            aria-pressed={isCurrent}
            disabled={disabled}
            onClick={onClick}
          >
            {label}
          </button>
          {isEditable && onEditClick && !droppableSnapshot.isDraggingOver && (
            <button
              type="button"
              aria-label={editLabel}
              title={editLabel}
              disabled={disabled}
              onClick={onEditClick}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 16 16 4l4 4L8 20H4z M13 7l4 4" />
              </svg>
            </button>
          )}
        </div>
      )}
    </Draggable>
  );
}
