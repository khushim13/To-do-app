import { useState } from "react";
import { useTask } from "../context/TaskContext";
import {
  DEFAULT_CATEGORIES,
  formatDueDateLabel,
  isTaskDueToday,
  isTaskOverdue,
  toastError,
  toastInfo,
  toastSuccess,
} from "../utils/utils";

const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const RECURRENCE_LABELS = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

const TaskItem = ({ task }) => {
  const {
    categories,
    toggleTaskDone,
    updateTask,
    deleteTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
  } = useTask();

  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [subtasksOpen, setSubtasksOpen] = useState(
    Boolean(task.subtasks && task.subtasks.length > 0)
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [busy, setBusy] = useState(false);

  // Edit form state
  const [editTitle, setEditTitle] = useState(task.title || "");
  const [editDescription, setEditDescription] = useState(
    task.description || ""
  );
  const [editPriority, setEditPriority] = useState(task.priority || "medium");
  const [editCategory, setEditCategory] = useState(task.category || "General");
  const [editDueDate, setEditDueDate] = useState(task.dueDate || "");
  const [editRecurrence, setEditRecurrence] = useState(
    task.recurrence || "none"
  );

  const overdue = isTaskOverdue(task);
  const dueToday = isTaskDueToday(task);
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((st) => st.completed).length;
  const subtaskPercent =
    subtasks.length > 0
      ? Math.round((completedSubtasks / subtasks.length) * 100)
      : 0;

  const availableCategories =
    categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  const startEditing = () => {
    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditPriority(task.priority || "medium");
    setEditCategory(task.category || "General");
    setEditDueDate(task.dueDate || "");
    setEditRecurrence(task.recurrence || "none");
    setIsEditing(true);
    setConfirmDelete(false);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toastError("Task title cannot be empty.");
      return;
    }

    setBusy(true);
    const res = await updateTask(task.id, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      priority: editPriority,
      category: editCategory,
      dueDate: editDueDate || null,
      recurrence: editRecurrence,
    });
    setBusy(false);

    if (res.ok) {
      toastSuccess("Task updated!");
      setIsEditing(false);
    } else {
      toastError(res.error || "Failed to update task.");
    }
  };

  const handleToggleDone = async () => {
    setBusy(true);
    const nextCompleted = !task.completed;
    const res = await toggleTaskDone(task.id, nextCompleted);
    setBusy(false);

    if (res.ok) {
      if (nextCompleted && res.nextTask) {
        toastSuccess("Task completed! Next recurring task scheduled.");
      } else if (nextCompleted) {
        toastSuccess("Task marked as done!");
      } else {
        toastInfo("Task reopened.");
      }
    } else {
      toastError(res.error || "Failed to update task status.");
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    const res = await deleteTask(task.id);
    setBusy(false);
    if (res.ok) {
      toastInfo("Task deleted.");
    } else {
      toastError(res.error || "Failed to delete task.");
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    const res = await addSubtask(task.id, trimmed);
    if (res.ok) {
      setNewSubtaskTitle("");
      setSubtasksOpen(true);
    } else {
      toastError(res.error || "Failed to add subtask.");
    }
  };

  const handleToggleSubtask = async (subtask) => {
    const res = await toggleSubtask(task.id, subtask.id, !subtask.completed);
    if (!res.ok) {
      toastError(res.error || "Failed to update subtask.");
    }
  };

  const handleDeleteSubtask = async (subtaskId) => {
    const res = await deleteSubtask(task.id, subtaskId);
    if (!res.ok) {
      toastError(res.error || "Failed to delete subtask.");
    }
  };

  const itemClasses = [
    "task-item",
    overdue ? "task-item--overdue" : "",
    task.completed ? "task-item--completed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (isEditing) {
    return (
      <div className={itemClasses}>
        <form className="task-edit-form" onSubmit={handleSaveEdit}>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Task title"
            aria-label="Edit task title"
          />
          <textarea
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            placeholder="Description (optional)"
            aria-label="Edit task description"
          />
          <div className="task-form-row">
            <select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value)}
              aria-label="Edit priority"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              aria-label="Edit category"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="task-form-row">
            <input
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              aria-label="Edit due date"
            />
            <select
              value={editRecurrence}
              onChange={(e) => setEditRecurrence(e.target.value)}
              aria-label="Edit recurrence"
            >
              <option value="none">No Repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div className="task-edit-actions">
            <button
              type="button"
              className="task-secondary-btn"
              onClick={() => setIsEditing(false)}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="task-save-btn"
              disabled={busy}
            >
              {busy ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={itemClasses}>
      <div className="task-header">
        <h4 className={task.completed ? "task-title--completed" : ""}>
          {task.title}
        </h4>
        <div className="task-badges">
          <span
            className={`priority-badge priority-badge--${
              task.priority || "medium"
            }`}
          >
            {PRIORITY_LABELS[task.priority] || "Medium"}
          </span>

          {task.category && (
            <span className="category-badge">{task.category}</span>
          )}

          {task.recurrence && task.recurrence !== "none" && (
            <span className="recurrence-badge" title="Recurring task">
              <svg
                className="recurrence-icon"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {RECURRENCE_LABELS[task.recurrence] || task.recurrence}
            </span>
          )}
        </div>
      </div>

      {task.dueDate && (
        <div
          className={`task-due-date ${
            overdue
              ? "task-due-date--overdue"
              : dueToday
              ? "task-due-date--today"
              : ""
          }`}
        >
          {overdue
            ? `Overdue · ${formatDueDateLabel(task.dueDate)}`
            : dueToday
            ? "Due Today"
            : `Due ${formatDueDateLabel(task.dueDate)}`}
        </div>
      )}

      <div className="task-content">
        <p className={!task.description ? "task-description--empty" : ""}>
          {task.description || "No description provided."}
        </p>

        <div className="task-actions">
          <button
            type="button"
            className={`task-done-btn ${
              task.completed ? "task-done-btn--reopen" : ""
            }`}
            onClick={handleToggleDone}
            disabled={busy}
          >
            {task.completed ? "Reopen" : "Done"}
          </button>

          <button
            type="button"
            className="task-icon-btn"
            onClick={startEditing}
            disabled={busy}
            title="Edit task"
          >
            Edit
          </button>

          {confirmDelete ? (
            <div className="delete-confirm-group">
              <button
                type="button"
                className="task-delete-confirm-btn"
                onClick={handleDelete}
                disabled={busy}
              >
                Confirm
              </button>
              <button
                type="button"
                className="task-icon-btn"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="task-icon-btn task-icon-btn--danger"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              title="Delete task"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Subtasks section */}
      <div className="subtasks-section">
        <button
          type="button"
          className="subtasks-toggle-btn"
          onClick={() => setSubtasksOpen((open) => !open)}
          aria-expanded={subtasksOpen}
        >
          <span className="subtasks-toggle-label">
            <span>{subtasksOpen ? "▾" : "▸"}</span>
            <span>Subtasks</span>
            <span className="subtasks-progress-badge">
              {completedSubtasks}/{subtasks.length}
            </span>
          </span>
          {subtasks.length > 0 && (
            <span className="subtasks-mini-bar" aria-hidden="true">
              <span
                className="subtasks-mini-bar-fill"
                style={{ width: `${subtaskPercent}%` }}
              />
            </span>
          )}
        </button>

        {subtasksOpen && (
          <div className="subtasks-panel">
            {subtasks.length === 0 ? (
              <p className="subtasks-empty">No subtasks yet. Break it down below.</p>
            ) : (
              <ul className="subtasks-list">
                {subtasks.map((st) => (
                  <li key={st.id} className="subtask-row">
                    <label className="subtask-checkbox-label">
                      <input
                        type="checkbox"
                        checked={Boolean(st.completed)}
                        onChange={() => handleToggleSubtask(st)}
                      />
                      <span
                        className={
                          st.completed ? "subtask-title--completed" : ""
                        }
                      >
                        {st.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="subtask-delete-btn"
                      onClick={() => handleDeleteSubtask(st.id)}
                      aria-label={`Delete subtask ${st.title}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form className="subtask-add-form" onSubmit={handleAddSubtask}>
              <input
                type="text"
                className="subtask-add-input"
                placeholder="Add a subtask..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
              />
              <button type="submit" className="subtask-add-btn">
                Add
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskItem;
