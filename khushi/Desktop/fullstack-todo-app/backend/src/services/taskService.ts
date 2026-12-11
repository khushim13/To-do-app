import { Op, WhereOptions } from "sequelize";
import { Task, Subtask } from "../models";
import { TaskPriority, TaskRecurrence } from "../models/task";
import { NotFoundError, ValidationError } from "../utils/errors";
import { getNextDueDate, isValidDateOnly } from "../utils/dateUtils";

const VALID_PRIORITIES: readonly TaskPriority[] = ["low", "medium", "high"];
const VALID_RECURRENCES: readonly TaskRecurrence[] = [
  "none",
  "daily",
  "weekly",
  "monthly",
];
const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export type TaskStatusFilter = "active" | "completed" | "all";
export type TaskSortBy = "newest" | "oldest" | "dueDate" | "priority";

export interface GetTasksFilters {
  status?: string;
  priority?: string;
  category?: string;
  search?: string;
  sortBy?: string;
  limit?: number;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  priority?: string;
  dueDate?: string | null;
  recurrence?: string;
  category?: string;
  subtasks?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  completed?: boolean;
  priority?: string;
  dueDate?: string | null;
  recurrence?: string;
  category?: string;
}

function normalizePriority(value?: string): TaskPriority {
  if (value === undefined || value === null || value === "") return "medium";
  if (VALID_PRIORITIES.includes(value as TaskPriority)) {
    return value as TaskPriority;
  }
  throw new ValidationError(
    `Invalid priority "${value}". Must be one of: ${VALID_PRIORITIES.join(", ")}`
  );
}

function normalizeRecurrence(value?: string): TaskRecurrence {
  if (value === undefined || value === null || value === "") return "none";
  if (VALID_RECURRENCES.includes(value as TaskRecurrence)) {
    return value as TaskRecurrence;
  }
  throw new ValidationError(
    `Invalid recurrence "${value}". Must be one of: ${VALID_RECURRENCES.join(", ")}`
  );
}

function normalizeDueDate(value?: string | null): string | null {
  if (value === undefined || value === null || value === "") return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (!isValidDateOnly(trimmed)) {
    throw new ValidationError(
      `Invalid dueDate "${value}". Expected format YYYY-MM-DD.`
    );
  }
  return trimmed;
}

function normalizeCategory(value?: string): string {
  if (value === undefined || value === null) return "General";
  const trimmed = String(value).trim();
  if (!trimmed) return "General";
  if (trimmed.length > 50) {
    throw new ValidationError("Category must be 50 characters or fewer.");
  }
  return trimmed;
}

function normalizeRequiredTitle(value: unknown, fieldLabel = "Title"): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ValidationError(`${fieldLabel} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 255) {
    throw new ValidationError(`${fieldLabel} must be 255 characters or fewer.`);
  }
  return trimmed;
}

function sortTasks(tasks: Task[], sortBy: TaskSortBy): Task[] {
  const copy = [...tasks];
  copy.sort((a, b) => {
    if (sortBy === "oldest") {
      return (
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
        a.id - b.id
      );
    }

    if (sortBy === "dueDate") {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
    }

    if (sortBy === "priority") {
      const rankDiff =
        (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
      if (rankDiff !== 0) return rankDiff;
    }

    return (
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
      b.id - a.id
    );
  });
  return copy;
}

const SUBTASK_INCLUDE = [
  {
    model: Subtask,
    as: "subtasks",
  },
];

class TaskService {
  async getTaskById(taskId: number): Promise<Task> {
    const task = await Task.findByPk(taskId, {
      include: SUBTASK_INCLUDE,
      order: [[{ model: Subtask, as: "subtasks" }, "createdAt", "ASC"]],
    });
    if (!task) {
      throw new NotFoundError("Task not found");
    }
    return task;
  }

  async getTasks(filters: GetTasksFilters = {}): Promise<Task[]> {
    const where: WhereOptions = {};

    if (filters.status === "active") {
      where.completed = false;
    } else if (filters.status === "completed") {
      where.completed = true;
    }

    if (
      filters.priority &&
      filters.priority !== "all" &&
      VALID_PRIORITIES.includes(filters.priority as TaskPriority)
    ) {
      where.priority = filters.priority;
    }

    if (filters.category && filters.category !== "all") {
      where.category = filters.category;
    }

    if (filters.search && filters.search.trim()) {
      const pattern = `%${filters.search.trim()}%`;
      (where as Record<symbol, unknown>)[Op.or] = [
        { title: { [Op.like]: pattern } },
        { description: { [Op.like]: pattern } },
        { category: { [Op.like]: pattern } },
      ];
    }

    const tasks = await Task.findAll({
      where,
      include: SUBTASK_INCLUDE,
      order: [
        ["createdAt", "DESC"],
        [{ model: Subtask, as: "subtasks" }, "createdAt", "ASC"],
      ],
    });

    const sortBy = (["newest", "oldest", "dueDate", "priority"].includes(
      filters.sortBy || ""
    )
      ? filters.sortBy
      : "newest") as TaskSortBy;

    const sorted = sortTasks(tasks, sortBy);

    if (
      filters.limit !== undefined &&
      Number.isInteger(filters.limit) &&
      filters.limit > 0
    ) {
      return sorted.slice(0, filters.limit);
    }

    return sorted;
  }

  async createTask(input: CreateTaskInput): Promise<Task> {
    const title = normalizeRequiredTitle(input.title, "Title");
    const description =
      typeof input.description === "string" ? input.description.trim() : "";
    const priority = normalizePriority(input.priority);
    const dueDate = normalizeDueDate(input.dueDate);
    const recurrence = normalizeRecurrence(input.recurrence);
    const category = normalizeCategory(input.category);

    const task = await Task.create({
      title,
      description,
      priority,
      dueDate,
      recurrence,
      category,
    });

    if (Array.isArray(input.subtasks) && input.subtasks.length > 0) {
      const validTitles = input.subtasks
        .map((s) => (typeof s === "string" ? s.trim() : ""))
        .filter((s) => s.length > 0);

      for (const subtaskTitle of validTitles) {
        await Subtask.create({
          taskId: task.id,
          title: subtaskTitle.slice(0, 255),
          completed: false,
        });
      }
    }

    return await this.getTaskById(task.id);
  }

  async updateTask(taskId: number, input: UpdateTaskInput): Promise<Task> {
    const task = await Task.findByPk(taskId);
    if (!task) {
      throw new NotFoundError("Task not found");
    }

    if (input.title !== undefined) {
      task.title = normalizeRequiredTitle(input.title, "Title");
    }
    if (input.description !== undefined) {
      task.description =
        typeof input.description === "string" ? input.description.trim() : "";
    }
    if (input.priority !== undefined) {
      task.priority = normalizePriority(input.priority);
    }
    if (input.dueDate !== undefined) {
      task.dueDate = normalizeDueDate(input.dueDate);
    }
    if (input.recurrence !== undefined) {
      task.recurrence = normalizeRecurrence(input.recurrence);
    }
    if (input.category !== undefined) {
      task.category = normalizeCategory(input.category);
    }
    if (input.completed !== undefined) {
      const nextCompleted = Boolean(input.completed);
      task.completed = nextCompleted;
      task.completedAt = nextCompleted ? new Date() : null;
    }

    await task.save();
    return await this.getTaskById(task.id);
  }

  async markTaskAsDone(
    taskId: number,
    completed = true
  ): Promise<{ task: Task; nextTask: Task | null }> {
    const existing = await this.getTaskById(taskId);
    const wasCompleted = existing.completed;

    existing.completed = completed;
    existing.completedAt = completed ? new Date() : null;
    await existing.save();

    let nextTask: Task | null = null;

    if (!wasCompleted && completed && existing.recurrence !== "none") {
      const nextDueDate = getNextDueDate(
        existing.dueDate,
        existing.recurrence
      );
      const existingSubtasks = (existing.get("subtasks") as Subtask[]) || [];
      nextTask = await this.createTask({
        title: existing.title,
        description: existing.description || "",
        priority: existing.priority,
        dueDate: nextDueDate,
        recurrence: existing.recurrence,
        category: existing.category,
        subtasks: existingSubtasks.map((st) => st.title),
      });
    }

    const updatedTask = await this.getTaskById(taskId);
    return { task: updatedTask, nextTask };
  }

  async deleteTask(taskId: number): Promise<{ message: string; id: number }> {
    const task = await Task.findByPk(taskId);
    if (!task) {
      throw new NotFoundError("Task not found");
    }
    await task.destroy();
    return { message: "Task deleted successfully", id: taskId };
  }

  async clearCompleted(): Promise<{ deletedCount: number }> {
    const deletedCount = await Task.destroy({
      where: { completed: true },
    });
    return { deletedCount };
  }

  async addSubtask(taskId: number, title: unknown): Promise<Subtask> {
    const task = await Task.findByPk(taskId);
    if (!task) {
      throw new NotFoundError("Task not found");
    }

    const cleanTitle = normalizeRequiredTitle(title, "Subtask title");
    return await Subtask.create({
      taskId,
      title: cleanTitle,
      completed: false,
    });
  }

  async updateSubtask(
    taskId: number,
    subtaskId: number,
    updates: { completed?: boolean; title?: unknown }
  ): Promise<Subtask> {
    const subtask = await Subtask.findOne({
      where: { id: subtaskId, taskId },
    });
    if (!subtask) {
      throw new NotFoundError("Subtask not found");
    }

    if (updates.title !== undefined) {
      subtask.title = normalizeRequiredTitle(updates.title, "Subtask title");
    }
    if (updates.completed !== undefined) {
      subtask.completed = Boolean(updates.completed);
    }

    await subtask.save();
    return subtask;
  }

  async deleteSubtask(
    taskId: number,
    subtaskId: number
  ): Promise<{ message: string; id: number }> {
    const subtask = await Subtask.findOne({
      where: { id: subtaskId, taskId },
    });
    if (!subtask) {
      throw new NotFoundError("Subtask not found");
    }

    await subtask.destroy();
    return { message: "Subtask deleted successfully", id: subtaskId };
  }
}

export default new TaskService();
